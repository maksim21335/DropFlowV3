import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import type { AuthRequest } from "../middleware/auth";

export const suppliersRouter = Router();
const supplierSchema = z.object({
  name: z.string().trim().min(1).max(180),
  contact: z.string().trim().max(240).optional().nullable(),
  notes: z.string().max(3000).optional().nullable()
});

suppliersRouter.get("/", async (req: AuthRequest, res, next) => {
  try {
    const items = await prisma.supplier.findMany({
      where: { workspaceId: req.workspaceId },
      orderBy: { name: "asc" }
    });
    res.json({ items });
  } catch (e) { next(e); }
});

suppliersRouter.post("/", async (req: AuthRequest, res, next) => {
  try {
    const input = supplierSchema.parse(req.body);
    const item = await prisma.supplier.create({
      data: { ...input, workspaceId: req.workspaceId! }
    });
    res.status(201).json({ item });
  } catch (e) { next(e); }
});

suppliersRouter.patch("/:id", async (req: AuthRequest, res, next) => {
  try {
    const input = supplierSchema.partial().parse(req.body);
    const found = await prisma.supplier.findFirst({ where: { id: String(req.params.id), workspaceId: req.workspaceId } });
    if (!found) return res.status(404).json({ error: "Поставщик не найден" });
    const item = await prisma.supplier.update({ where: { id: found.id }, data: input });
    res.json({ item });
  } catch (e) { next(e); }
});

suppliersRouter.delete("/:id", async (req: AuthRequest, res, next) => {
  try {
    const found = await prisma.supplier.findFirst({ where: { id: String(req.params.id), workspaceId: req.workspaceId } });
    if (!found) return res.status(404).json({ error: "Поставщик не найден" });
    await prisma.supplier.delete({ where: { id: found.id } });
    res.status(204).end();
  } catch (e) { next(e); }
});