import { Router } from "express";
import type { AuthRequest } from "../middleware/auth";

export const integrationsRouter = Router();

async function avitoAccessToken() {
  const clientId = process.env.AVITO_CLIENT_ID;
  const clientSecret = process.env.AVITO_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("AVITO_NOT_CONFIGURED");
  const response = await fetch("https://api.avito.ru/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: clientId, client_secret: clientSecret }),
    signal: AbortSignal.timeout(12000)
  });
  const body = await response.json().catch(() => ({})) as { access_token?: string; error_description?: string; error?: string };
  if (!response.ok || !body.access_token) throw new Error("AVITO_AUTH_FAILED");
  return body.access_token;
}

integrationsRouter.get("/status", (_req, res) => {
  res.json({
    avito: { configured: !!(process.env.AVITO_CLIENT_ID && process.env.AVITO_CLIENT_SECRET), mode: "client_credentials", note: "Проверка API своего аккаунта; доступ к заказам зависит от одобренных прав." },
    telegram: { configured: !!(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID), note: "Бот отправляет уведомления в настроенный чат." }
  });
});

integrationsRouter.post("/avito/test", async (_req: AuthRequest, res) => {
  try {
    const token = await avitoAccessToken();
    const response = await fetch("https://api.avito.ru/core/v1/accounts/self", {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(12000)
    });
    const data = await response.json().catch(() => ({})) as Record<string, unknown>;
    if (!response.ok) return res.status(response.status === 401 || response.status === 403 ? 403 : 502).json({ ok: false, error: "Авито выдало отказ при запросе профиля. Проверь доступы приложения и права API." });
    return res.json({ ok: true, account: data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "AVITO_NOT_CONFIGURED") return res.status(503).json({ ok: false, error: "На сервере не заданы AVITO_CLIENT_ID и AVITO_CLIENT_SECRET." });
    return res.status(502).json({ ok: false, error: "Не удалось авторизоваться в Авито API. Проверь ключи, доступ и доступность API." });
  }
});

integrationsRouter.post("/telegram/test", async (_req: AuthRequest, res) => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return res.status(503).json({ ok: false, error: "На сервере не заданы TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID." });
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: "✅ DROP FLOW: тестовое уведомление. Связь с Telegram работает." }),
      signal: AbortSignal.timeout(12000)
    });
    const data = await response.json().catch(() => ({})) as { ok?: boolean; description?: string };
    if (!response.ok || !data.ok) return res.status(502).json({ ok: false, error: "Telegram не принял сообщение. Проверь токен бота и chat ID." });
    return res.json({ ok: true, message: "Тестовое сообщение отправлено." });
  } catch {
    return res.status(502).json({ ok: false, error: "Не удалось связаться с Telegram API." });
  }
});
