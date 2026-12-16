import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import type { AuthRequest } from "../middleware/auth";

export const ordersRouter = Router();
const orderSchema = z.object({
  grossRevenue: z.coerce.number().min(0).max(999999999),
  platformFee: z.coerce.number().min(0).default(0),
  deliveryCost: z.coerce.number().min(0).default(0),
  otherCosts: z.coerce.number().min(0).default(0),
  notes: z.string().max(2000).optional(),
  items: z.array(z.object({
    productId: z.string().optional(),
    productName: z.string().min(1).max(180),
    quantity: z.coerce.number().int().min(1).max(1000),
    unitPurchaseCost: z.coerce.number().min(0),
    unitSalePrice: z.coerce.number().min(0)
  })).min(1)
});

ordersRouter.get("/", async (req: AuthRequest, res, next) => {
  try {
    const items = await prisma.order.findMany({
      where: { workspaceId: req.workspaceId },
      include: { items: true },
      orderBy: { orderedAt: "desc" }
    });
    res.json({ items });
  } catch (e) { next(e); }
});

ordersRouter.post("/", async (req: AuthRequest, res, next) => {
  try {
    const input = orderSchema.parse(req.body);
    const ids = input.items.map(i => i.productId).filter((v): v is string => !!v);
    if (ids.length) {
      const owned = await prisma.product.count({ where: { id: { in: ids }, workspaceId: req.workspaceId } });
      if (owned !== new Set(ids).size) return res.status(400).json({ error: "Один из товаров не принадлежит этому пространству" });
    }
    const order = await prisma.order.create({
      data: {
        workspaceId: req.workspaceId!,
        grossRevenue: input.grossRevenue,
        platformFee: input.platformFee,
        deliveryCost: input.deliveryCost,
        otherCosts: input.otherCosts,
        notes: input.notes,
        items: {
          create: input.items.map(item => ({
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            // Cost and sale price are snapshots: future product edits must not rewrite history.
            unitPurchaseCost: item.unitPurchaseCost,
            unitSalePrice: item.unitSalePrice
          }))
        }
      },
      include: { items: true }
    });
    res.status(201).json({ item: order });
  } catch (e) { next(e); }
});

ordersRouter.patch("/:id/status", async (req: AuthRequest, res, next) => {
  try {
    const input = z.object({ status: z.enum(["NEW", "IN_TRANSIT", "COMPLETED", "CANCELLED", "RETURNED"]) }).parse(req.body);
    const found = await prisma.order.findFirst({ where: { id: String(req.params.id), workspaceId: req.workspaceId } });
    if (!found) return res.status(404).json({ error: "Заказ не найден" });
    const item = await prisma.order.update({
      where: { id: found.id },
      data: {
        status: input.status,
        completedAt: input.status === "COMPLETED" ? new Date() : null
      },
      include: { items: true }
    });
    res.json({ item });
  } catch (e) { next(e); }
});