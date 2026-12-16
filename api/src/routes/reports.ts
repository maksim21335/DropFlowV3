import { Router } from "express";
import { prisma } from "../db";
import type { AuthRequest } from "../middleware/auth";

export const reportsRouter = Router();

reportsRouter.get("/summary", async (req: AuthRequest, res, next) => {
  try {
    const [orders, expenses, productCount] = await Promise.all([
      prisma.order.findMany({
        where: { workspaceId: req.workspaceId, status: "COMPLETED" },
        include: { items: true },
        orderBy: { orderedAt: "desc" }
      }),
      prisma.expense.aggregate({
        where: { workspaceId: req.workspaceId },
        _sum: { amount: true },
        _count: { _all: true }
      }),
      prisma.product.count({ where: { workspaceId: req.workspaceId } })
    ]);

    const revenue = orders.reduce((sum, order) => sum + Number(order.grossRevenue), 0);
    const purchaseCost = orders.reduce((sum, order) =>
      sum + order.items.reduce((lineSum, item) =>
        lineSum + Number(item.unitPurchaseCost) * item.quantity, 0), 0);
    const orderFees = orders.reduce((sum, order) =>
      sum + Number(order.platformFee) + Number(order.deliveryCost) + Number(order.otherCosts), 0);
    const generalExpenses = Number(expenses._sum.amount || 0);
    const grossProfit = revenue - purchaseCost - orderFees;

    res.json({
      period: "all_time",
      currency: "RUB",
      ordersCompleted: orders.length,
      products: productCount,
      revenue,
      purchaseCost,
      orderFees,
      grossProfit,
      generalExpenses,
      netProfit: grossProfit - generalExpenses,
      expensesCount: expenses._count._all
    });
  } catch (e) { next(e); }
});