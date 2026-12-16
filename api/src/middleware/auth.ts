import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../db";

export type AuthRequest = Request & { userId?: string; workspaceId?: string };

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const header = req.header("authorization");
    if (!header?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Требуется авторизация" });
    }
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error("JWT_SECRET is not configured");
    const payload = jwt.verify(header.slice(7), secret) as jwt.JwtPayload;
    if (typeof payload.sub !== "string" || typeof payload.workspaceId !== "string") {
      return res.status(401).json({ error: "Недействительный токен" });
    }
    const membership = await prisma.membership.findUnique({
      where: { userId_workspaceId: { userId: payload.sub, workspaceId: payload.workspaceId } },
      select: { userId: true, workspaceId: true }
    });
    if (!membership) return res.status(403).json({ error: "Нет доступа к рабочему пространству" });
    req.userId = membership.userId;
    req.workspaceId = membership.workspaceId;
    next();
  } catch {
    return res.status(401).json({ error: "Сессия недействительна или истекла" });
  }
}