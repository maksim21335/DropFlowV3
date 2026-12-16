import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../db";

export const authRouter = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254).transform(v => v.toLowerCase()),
  password: z.string().min(10).max(128),
  workspaceName: z.string().trim().min(2).max(100).optional()
});

const loginSchema = z.object({
  email: z.string().trim().email().transform(v => v.toLowerCase()),
  password: z.string().min(1).max(128)
});

function issueToken(userId: string, workspaceId: string) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("JWT_SECRET must contain at least 32 characters");
  return jwt.sign({ workspaceId }, secret, { subject: userId, expiresIn: process.env.JWT_EXPIRES_IN || "12h" });
}

authRouter.post("/register", async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) return res.status(409).json({ error: "Аккаунт с таким email уже существует" });
    const passwordHash = await bcrypt.hash(input.password, 12);
    const result = await prisma.$transaction(async tx => {
      const user = await tx.user.create({
        data: { name: input.name, email: input.email, passwordHash }
      });
      const workspace = await tx.workspace.create({
        data: { name: input.workspaceName || "Мой бизнес" }
      });
      await tx.membership.create({
        data: { userId: user.id, workspaceId: workspace.id, role: "OWNER" }
      });
      return { user, workspace };
    });
    return res.status(201).json({
      token: issueToken(result.user.id, result.workspace.id),
      user: { id: result.user.id, name: result.user.name, email: result.user.email },
      workspace: { id: result.workspace.id, name: result.workspace.name }
    });
  } catch (error) { next(error); }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: input.email },
      include: { memberships: { include: { workspace: true }, orderBy: { createdAt: "asc" } } }
    });
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      return res.status(401).json({ error: "Неверный email или пароль" });
    }
    const membership = user.memberships[0];
    if (!membership) return res.status(403).json({ error: "Нет доступного рабочего пространства" });
    return res.json({
      token: issueToken(user.id, membership.workspaceId),
      user: { id: user.id, name: user.name, email: user.email },
      workspace: { id: membership.workspace.id, name: membership.workspace.name }
    });
  } catch (error) { next(error); }
});