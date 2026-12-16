import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { ZodError } from "zod";
import { prisma } from "./db";
import { authRouter } from "./routes/auth";
import { productsRouter } from "./routes/products";
import { ordersRouter } from "./routes/orders";
import { suppliersRouter } from "./routes/suppliers";
import { expensesRouter } from "./routes/expenses";
import { reportsRouter } from "./routes/reports";
import { integrationsRouter } from "./routes/integrations";
import { requireAuth } from "./middleware/auth";

const app = express();
app.disable("x-powered-by");
app.use(helmet());
const allowedOrigins = (process.env.CORS_ORIGINS || "http://localhost:5173").split(",").map(v => v.trim());
app.use(cors({ origin: (origin, callback) => {
  if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
  return callback(new Error("Origin is not allowed by CORS"));
} }));
app.use(express.json({ limit: "1mb" }));
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: "draft-8", legacyHeaders: false }), authRouter);
app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "drop-flow-api" }));
app.get("/api/me", requireAuth, async (req: any, res, next) => {
  try {
    const membership = await prisma.membership.findUnique({
      where: { userId_workspaceId: { userId: req.userId, workspaceId: req.workspaceId } },
      include: { user: { select: { id: true, name: true, email: true } }, workspace: true }
    });
    if (!membership) return res.status(404).json({ error: "Профиль не найден" });
    res.json({ user: membership.user, workspace: membership.workspace, role: membership.role });
  } catch (e) { next(e); }
});
app.use("/api/products", requireAuth, productsRouter);
app.use("/api/orders", requireAuth, ordersRouter);
app.use("/api/suppliers", requireAuth, suppliersRouter);
app.use("/api/expenses", requireAuth, expensesRouter);
app.use("/api/reports", requireAuth, reportsRouter);
app.use("/api/integrations", requireAuth, integrationsRouter);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof ZodError) return res.status(400).json({ error: "Проверь введённые данные", details: err.issues });
  if (process.env.NODE_ENV !== "production") console.error(err);
  return res.status(500).json({ error: "Внутренняя ошибка сервера" });
});

const port = Number(process.env.PORT || 4000);
const server = app.listen(port, () => console.log(`DROP FLOW API listening on :${port}`));
async function shutdown() {
  server.close(async () => { await prisma.$disconnect(); process.exit(0); });
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);