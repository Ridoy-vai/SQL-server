import { Router } from "express";
import prisma from "../lib/prisma";

const router = Router();

/**
 * MODELS (add to schema.prisma, then run:
 *   npx prisma migrate dev --name add_cart_tables
 * ):
 *
 * model Cart {
 *   id        String     @id @default(uuid())
 *   userId    String     @unique
 *   user      User       @relation(fields: [userId], references: [id])
 *   items     CartItem[]
 *   createdAt DateTime   @default(now())
 *   updatedAt DateTime   @updatedAt
 *
 *   @@map("cart-table")
 * }
 *
 * model CartItem {
 *   id        String   @id @default(uuid())
 *   cartId    String
 *   cart      Cart     @relation(fields: [cartId], references: [id], onDelete: Cascade)
 *   productId String
 *   product   Product  @relation(fields: [productId], references: [id])
 *   quantity  Int      @default(1)
 *   createdAt DateTime @default(now())
 *   updatedAt DateTime @updatedAt
 *
 *   @@unique([cartId, productId])
 *   @@map("cart-item-table")
 * }
 *
 * Also add these two lines to your EXISTING models:
 *   model User    { ... cart  Cart?      ... }
 *   model Product { ... cartItems CartItem[] ... }
 *
 * Mount in your server entry:
 *   import cartRoutes from "./routes/cart.routes";
 *   app.use("/cart", cartRoutes);
 *
 * No auth middleware here — the caller passes `userId` directly
 * (query param for GET, body field for POST/PUT/DELETE).
 */

const cartInclude = {
    items: {
        include: { product: true },
        orderBy: { createdAt: "asc" },
    },
} as const;

async function getOrCreateCart(userId) {
    let cart = await prisma.cart.findUnique({
        where: { userId },
        include: cartInclude,
    });

    if (!cart) {
        cart = await prisma.cart.create({
            data: { userId },
            include: cartInclude,
        });
    }

    return cart;
}

// GET /cart?userId=xxx
router.get("/", async (req, res) => {
    try {
        const { userId } = req.query;

        if (!userId) {
            return res
                .status(400)
                .json({ success: false, message: "userId আবশ্যক" });
        }

        const cart = await getOrCreateCart(String(userId));

        res.json({
            success: true,
            message: "Cart retrieved successfully",
            data: cart,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
});

// POST /cart/items — add a product (increments quantity if already in cart)
// body: { userId, productId, quantity }
router.post("/items", async (req, res) => {
    try {
        const { userId, productId, quantity = 1 } = req.body;

        if (!userId) {
            return res
                .status(400)
                .json({ success: false, message: "userId আবশ্যক" });
        }

        if (!productId) {
            return res
                .status(400)
                .json({ success: false, message: "productId আবশ্যক" });
        }

        const qty = Number(quantity);
        if (!Number.isInteger(qty) || qty <= 0) {
            return res
                .status(400)
                .json({ success: false, message: "সঠিক পরিমাণ দিন" });
        }

        const product = await prisma.product.findUnique({ where: { id: productId } });
        if (!product) {
            return res
                .status(404)
                .json({ success: false, message: "পণ্য পাওয়া যায়নি" });
        }

        const cart = await getOrCreateCart(userId);
        const existingItem = cart.items.find((i) => i.productId === productId);
        const nextQty = (existingItem?.quantity ?? 0) + qty;

        if (nextQty > product.stock) {
            return res.status(400).json({
                success: false,
                message: `স্টকে মাত্র ${product.stock} ${product.unit ?? ""} আছে`,
            });
        }

        await prisma.cartItem.upsert({
            where: { cartId_productId: { cartId: cart.id, productId } },
            create: { cartId: cart.id, productId, quantity: qty },
            update: { quantity: nextQty },
        });

        const updatedCart = await prisma.cart.findUnique({
            where: { id: cart.id },
            include: cartInclude,
        });

        res.status(201).json({
            success: true,
            message: "পণ্য কার্টে যোগ হয়েছে",
            data: updatedCart,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
});

// PUT /cart/items/:productId — set an exact quantity (quantity <= 0 removes the item)
// body: { userId, quantity }
router.put("/items/:productId", async (req, res) => {
    try {
        const { productId } = req.params;
        const { userId, quantity } = req.body;
        const qty = Number(quantity);

        if (!userId) {
            return res
                .status(400)
                .json({ success: false, message: "userId আবশ্যক" });
        }

        if (!Number.isInteger(qty)) {
            return res
                .status(400)
                .json({ success: false, message: "সঠিক পরিমাণ দিন" });
        }

        const cart = await getOrCreateCart(userId);
        const existingItem = cart.items.find((i) => i.productId === productId);

        if (!existingItem) {
            return res
                .status(404)
                .json({ success: false, message: "এই পণ্যটি কার্টে নেই" });
        }

        if (qty <= 0) {
            await prisma.cartItem.delete({ where: { id: existingItem.id } });
        } else {
            const product = await prisma.product.findUnique({ where: { id: productId } });
            if (product && qty > product.stock) {
                return res.status(400).json({
                    success: false,
                    message: `স্টকে মাত্র ${product.stock} ${product.unit ?? ""} আছে`,
                });
            }
            await prisma.cartItem.update({
                where: { id: existingItem.id },
                data: { quantity: qty },
            });
        }

        const updatedCart = await prisma.cart.findUnique({
            where: { id: cart.id },
            include: cartInclude,
        });

        res.json({
            success: true,
            message: "কার্ট আপডেট হয়েছে",
            data: updatedCart,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
});

// DELETE /cart/items/:productId — remove a single line item
// body: { userId }
router.delete("/items/:productId", async (req, res) => {
    try {
        const { productId } = req.params;
        const { userId } = req.body;

        if (!userId) {
            return res
                .status(400)
                .json({ success: false, message: "userId আবশ্যক" });
        }

        const cart = await getOrCreateCart(userId);
        const existingItem = cart.items.find((i) => i.productId === productId);

        if (!existingItem) {
            return res
                .status(404)
                .json({ success: false, message: "এই পণ্যটি কার্টে নেই" });
        }

        await prisma.cartItem.delete({ where: { id: existingItem.id } });

        const updatedCart = await prisma.cart.findUnique({
            where: { id: cart.id },
            include: cartInclude,
        });

        res.json({
            success: true,
            message: "পণ্য কার্ট থেকে সরানো হয়েছে",
            data: updatedCart,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
});

// DELETE /cart — clear the whole cart
// body: { userId }
router.delete("/", async (req, res) => {
    try {
        const { userId } = req.body;

        if (!userId) {
            return res
                .status(400)
                .json({ success: false, message: "userId আবশ্যক" });
        }

        const cart = await getOrCreateCart(userId);
        await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });

        const updatedCart = await prisma.cart.findUnique({
            where: { id: cart.id },
            include: cartInclude,
        });

        res.json({
            success: true,
            message: "কার্ট খালি করা হয়েছে",
            data: updatedCart,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
});

export default router;