import { Router } from "express";
import prisma from "../lib/prisma";

const router = Router();

// CREATE
// body: { userId: string, items: [{ productId: string, quantity: number, price: number }] }
// NOTE: your Order model has both a top-level `quantity` field AND an `items` relation.
// Here `quantity` is stored as the sum of all item quantities — adjust if you intended
// something different (e.g. single-item orders only).
router.post("/", async (req, res) => {
  try {
    const { userId, items } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ success: false, message: "Order must have at least one item" });
    }

    const totalAmount = items.reduce(
      (sum: number, item: { price: number; quantity: number }) => sum + item.price * item.quantity,
      0
    );
    const totalQuantity = items.reduce((sum: number, item: { quantity: number }) => sum + item.quantity, 0);

    const order = await prisma.order.create({
      data: {
        userId,
        totalAmount,
        quantity: totalQuantity,
        items: {
          create: items.map((item: { productId: string; quantity: number; price: number }) => ({
            productId: item.productId,
            quantity: item.quantity,
            price: item.price,
          })),
        },
      },
      include: { items: true },
    });

    res.json({ success: true, message: "Order created successfully", data: order });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// GET ALL
router.get("/", async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      include: { items: true, user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "desc" },
    });
    res.json({ success: true, message: "Orders retrieved successfully", data: orders });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// GET ONE
router.get("/:id", async (req, res) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: { items: true, user: { select: { id: true, name: true, email: true } } },
    });

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    res.json({ success: true, message: "Order retrieved successfully", data: order });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// DELETE
router.delete("/:id", async (req, res) => {
  try {
    // Remove line items first — Prisma won't cascade automatically
    await prisma.orderItem.deleteMany({ where: { orderId: req.params.id } });
    const order = await prisma.order.delete({ where: { id: req.params.id } });

    res.json({ success: true, message: "Order deleted successfully", data: order });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;