import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import type { AuthRequest } from "../middleware/auth";

export const productsRouter = Router();
const productSchema = z.object({
  name: z.string().trim().min(1).max(180),
  sku: z.string().trim().max(80).optional().nullable(),
  purchaseCost: z.coerce.number().min(0).max(999999999),
  salePrice: z.coerce.number().min(0).max(999999999),
  notes: z.string().max(2000).optional().nullable()
});

productsRouter.get("/", async (req: AuthRequest, res, next) => {
  try {
    const items = await prisma.product.findMany({
      where: { workspaceId: req.workspaceId },
      orderBy: { updatedAt: "desc" },
      include: { listings: true }
    });
    res.json({ items });
  } catch (e) { next(e); }
});

productsRouter.post("/", async (req: AuthRequest, res, next) => {
  try {
    const input = productSchema.parse(req.body);
    const item = await prisma.product.create({
      data: { ...input, sku: input.sku || null, workspaceId: req.workspaceId! }
    });
    res.status(201).json({ item });
  } catch (e) { next(e); }
});

productsRouter.patch("/:id", async (req: AuthRequest, res, next) => {
  try {
    const input = productSchema.partial().parse(req.body);
    const found = await prisma.product.findFirst({ where: { id: String(req.params.id), workspaceId: req.workspaceId } });
    if (!found) return res.status(404).json({ error: "Товар не найден" });
    const item = await prisma.product.update({ where: { id: found.id }, data: input });
    res.json({ item });
  } catch (e) { next(e); }
});

productsRouter.delete("/:id", async (req: AuthRequest, res, next) => {
  try {
    const found = await prisma.product.findFirst({ where: { id: String(req.params.id), workspaceId: req.workspaceId } });
    if (!found) return res.status(404).json({ error: "Товар не найден" });
    await prisma.product.delete({ where: { id: found.id } });
    res.status(204).end();
  } catch (e) { next(e); }
});