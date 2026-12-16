import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import type { AuthRequest } from "../middleware/auth";
import { sendTelegramNotification } from "../services/telegram";

export const ordersRouter = Router();
const itemSchema = z.object({
  productId: z.string().optional().nullable(),
  productName: z.string().trim().min(1).max(180),
  quantity: z.coerce.number().int().min(1).max(1000),
  unitPurchaseCost: z.coerce.number().min(0).max(999999999),
  unitSalePrice: z.coerce.number().min(0).max(999999999)
});
const orderSchema = z.object({
  grossRevenue: z.coerce.number().min(0).max(999999999),
  platformFee: z.coerce.number().min(0).default(0),
  deliveryCost: z.coerce.number().min(0).default(0),
  otherCosts: z.coerce.number().min(0).default(0),
  notes: z.string().max(2000).optional().nullable(),
  orderedAt: z.coerce.date().optional(),
  customerReference: z.string().max(180).optional().nullable(),
  items: z.array(itemSchema).min(1).max(100)
});
async function validateProducts(workspaceId: string, items: z.infer<typeof itemSchema>[]) {
  const ids = items.map(i => i.productId).filter((v): v is string => !!v);
  if (!ids.length) return true;
  const owned = await prisma.product.count({ where: { id: { in: ids }, workspaceId } });
  return owned === new Set(ids).size;
}
ordersRouter.get("/", async (req: AuthRequest, res, next) => {
  try {
    const items = await prisma.order.findMany({ where: { workspaceId: req.workspaceId }, include: { items: true }, orderBy: { orderedAt: "desc" }, take: 500 });
    res.json({ items });
  } catch (e) { next(e); }
});
ordersRouter.get("/:id", async (req: AuthRequest, res, next) => {
  try {
    const item = await prisma.order.findFirst({ where: { id: String(req.params.id), workspaceId: req.workspaceId }, include: { items: true } });
    if (!item) return res.status(404).json({ error: "Заказ не найден" });
    res.json({ item });
  } catch (e) { next(e); }
});
ordersRouter.post("/", async (req: AuthRequest, res, next) => {
  try {
    const input = orderSchema.parse(req.body);
    if (!(await validateProducts(req.workspaceId!, input.items))) return res.status(400).json({ error: "Один из товаров не принадлежит этому пространству" });
    const order = await prisma.order.create({
      data: {
        workspaceId: req.workspaceId!, grossRevenue: input.grossRevenue, platformFee: input.platformFee,
        deliveryCost: input.deliveryCost, otherCosts: input.otherCosts, notes: input.notes,
        orderedAt: input.orderedAt, customerReference: input.customerReference,
        items: { create: input.items.map(item => ({
          productId: item.productId || null, productName: item.productName, quantity: item.quantity,
          unitPurchaseCost: item.unitPurchaseCost, unitSalePrice: item.unitSalePrice
        })) }
      }, include: { items: true }
    });
    void sendTelegramNotification(`🛍 DROP FLOW: новый заказ создан. Сумма: ${Number(order.grossRevenue).toFixed(2)} ₽. Статус: ${order.status}.`);
    void sendTelegramNotification(`🛍 DROP FLOW: новый заказ создан. Сумма: ${Number(order.grossRevenue).toFixed(2)} ₽. Статус: ${order.status}.`);
    res.status(201).json({ item: order });
  } catch (e) { next(e); }
});
ordersRouter.patch("/:id", async (req: AuthRequest, res, next) => {
  try {
    const input = orderSchema.partial().parse(req.body);
    const found = await prisma.order.findFirst({ where: { id: String(req.params.id), workspaceId: req.workspaceId } });
    if (!found) return res.status(404).json({ error: "Заказ не найден" });
    if (input.items && !(await validateProducts(req.workspaceId!, input.items))) return res.status(400).json({ error: "Один из товаров не принадлежит этому пространству" });
    const item = await prisma.order.update({
      where: { id: found.id },
      data: {
        grossRevenue: input.grossRevenue, platformFee: input.platformFee, deliveryCost: input.deliveryCost,
        otherCosts: input.otherCosts, notes: input.notes, orderedAt: input.orderedAt,
        customerReference: input.customerReference,
        ...(input.items ? { items: { deleteMany: {}, create: input.items.map(line => ({
          productId: line.productId || null, productName: line.productName, quantity: line.quantity,
          unitPurchaseCost: line.unitPurchaseCost, unitSalePrice: line.unitSalePrice
        })) } } : {})
      }, include: { items: true }
    });
    res.json({ item });
  } catch (e) { next(e); }
});
ordersRouter.patch("/:id/status", async (req: AuthRequest, res, next) => {
  try {
    const input = z.object({ status: z.enum(["NEW", "IN_TRANSIT", "COMPLETED", "CANCELLED", "RETURNED"]) }).parse(req.body);
    const found = await prisma.order.findFirst({ where: { id: String(req.params.id), workspaceId: req.workspaceId } });
    if (!found) return res.status(404).json({ error: "Заказ не найден" });
    const item = await prisma.order.update({
      where: { id: found.id },
      data: { status: input.status, completedAt: input.status === "COMPLETED" ? (found.completedAt || new Date()) : null },
      include: { items: true }
    });
    if (found.status !== input.status) void sendTelegramNotification(`📦 DROP FLOW: статус заказа изменён: ${found.status} → ${input.status}.`);
    res.json({ item });
  } catch (e) { next(e); }
});
ordersRouter.delete("/:id", async (req: AuthRequest, res, next) => {
  try {
    const found = await prisma.order.findFirst({ where: { id: String(req.params.id), workspaceId: req.workspaceId } });
    if (!found) return res.status(404).json({ error: "Заказ не найден" });
    await prisma.order.delete({ where: { id: found.id } });
    res.status(204).end();
  } catch (e) { next(e); }
});
