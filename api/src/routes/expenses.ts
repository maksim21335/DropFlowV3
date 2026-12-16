import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import type { AuthRequest } from "../middleware/auth";

export const expensesRouter = Router();
const expenseSchema = z.object({
  title: z.string().trim().min(1).max(180),
  category: z.enum(["ADVERTISING", "PACKAGING", "SUBSCRIPTION", "COMMISSION", "DELIVERY", "OTHER"]).default("OTHER"),
  amount: z.coerce.number().positive().max(999999999),
  spentAt: z.coerce.date().optional(),
  notes: z.string().max(2000).optional().nullable()
});

expensesRouter.get("/", async (req: AuthRequest, res, next) => {
  try {
    const items = await prisma.expense.findMany({
      where: { workspaceId: req.workspaceId },
      orderBy: { spentAt: "desc" }
    });
    const total = items.reduce((sum, item) => sum + Number(item.amount), 0);
    res.json({ items, total });
  } catch (e) { next(e); }
});

expensesRouter.post("/", async (req: AuthRequest, res, next) => {
  try {
    const input = expenseSchema.parse(req.body);
    const item = await prisma.expense.create({
      data: { ...input, workspaceId: req.workspaceId! }
    });
    res.status(201).json({ item });
  } catch (e) { next(e); }
});

expensesRouter.patch("/:id", async (req: AuthRequest, res, next) => {
  try {
    const input = expenseSchema.partial().parse(req.body);
    const found = await prisma.expense.findFirst({ where: { id: String(req.params.id), workspaceId: req.workspaceId } });
    if (!found) return res.status(404).json({ error: "Расход не найден" });
    const item = await prisma.expense.update({ where: { id: found.id }, data: input });
    res.json({ item });
  } catch (e) { next(e); }
});

expensesRouter.delete("/:id", async (req: AuthRequest, res, next) => {
  try {
    const found = await prisma.expense.findFirst({ where: { id: String(req.params.id), workspaceId: req.workspaceId } });
    if (!found) return res.status(404).json({ error: "Расход не найден" });
    await prisma.expense.delete({ where: { id: found.id } });
    res.status(204).end();
  } catch (e) { next(e); }
});