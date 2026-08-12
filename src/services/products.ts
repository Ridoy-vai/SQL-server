import { Router } from "express";
import prisma from "../lib/prisma";

const router = Router();

const VALID_CATEGORIES = [
    "vegetables",
    "grocery",
    "fruits",
    "fish",
    "meat",
    "dairy",
    "oil",
    "snacks",
];

const VALID_UNITS = [
    "kg",
    "gram",
    "litre",
    "ml",
    "piece",
    "dozen",
    "packet",
    "bundle",
];

// CREATE
router.post("/", async (req, res) => {
    try {
        const { name, description, price, stock, imageUrl } = req.body;

        const product = await prisma.product.create({
            data: { name, description, price, stock, imageUrl },
        });

        res.json({
            success: true,
            message: "Product created successfully",
            data: product,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Internal Server Error" });
    }
});

/// GET ALL
router.get("/", async (req, res) => {
    try {
        const products = await prisma.product.findMany({
            orderBy: { createdAt: "desc" },
        });
        res.json({
            success: true,
            message: "Products retrieved successfully",
            data: products,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
});

// GET ONE
router.get("/:id", async (req, res) => {
    try {
        const product = await prisma.product.findUnique({
            where: { id: req.params.id },
        });

        if (!product) {
            return res
                .status(404)
                .json({ success: false, message: "Product not found" });
        }

        res.json({
            success: true,
            message: "Product retrieved successfully",
            data: product,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
});

// CREATE
router.post("/", async (req, res) => {
    try {
        const { name, category, description, price, unit, stock, imageUrl } =
            req.body;

        if (!name || typeof name !== "string" || !name.trim()) {
            return res
                .status(400)
                .json({ success: false, message: "নাম আবশ্যক" });
        }

        if (price === undefined || isNaN(Number(price)) || Number(price) < 0) {
            return res
                .status(400)
                .json({ success: false, message: "সঠিক মূল্য দিন" });
        }

        if (category && !VALID_CATEGORIES.includes(category)) {
            return res
                .status(400)
                .json({ success: false, message: "সঠিক ক্যাটাগরি নির্বাচন করুন" });
        }

        if (unit && !VALID_UNITS.includes(unit)) {
            return res
                .status(400)
                .json({ success: false, message: "সঠিক একক নির্বাচন করুন" });
        }

        const product = await prisma.product.create({
            data: {
                name: name.trim(),
                category: category || undefined,
                description: description?.trim() || null,
                price: Number(price),
                unit: unit || undefined,
                stock: stock !== undefined ? Number(stock) : 0,
                imageUrl: imageUrl?.trim() || null,
            },
        });

        res.status(201).json({
            success: true,
            message: "Product created successfully",
            data: product,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
});

// UPDATE
router.put("/:id", async (req, res) => {
    try {
        const existing = await prisma.product.findUnique({
            where: { id: req.params.id },
        });

        if (!existing) {
            return res
                .status(404)
                .json({ success: false, message: "Product not found" });
        }

        const { name, category, description, price, unit, stock, imageUrl } =
            req.body;

        if (category && !VALID_CATEGORIES.includes(category)) {
            return res
                .status(400)
                .json({ success: false, message: "সঠিক ক্যাটাগরি নির্বাচন করুন" });
        }

        if (unit && !VALID_UNITS.includes(unit)) {
            return res
                .status(400)
                .json({ success: false, message: "সঠিক একক নির্বাচন করুন" });
        }

        const product = await prisma.product.update({
            where: { id: req.params.id },
            data: {
                ...(name !== undefined && { name: name.trim() }),
                ...(category !== undefined && { category }),
                ...(description !== undefined && { description: description?.trim() || null }),
                ...(price !== undefined && { price: Number(price) }),
                ...(unit !== undefined && { unit }),
                ...(stock !== undefined && { stock: Number(stock) }),
                ...(imageUrl !== undefined && { imageUrl: imageUrl?.trim() || null }),
            },
        });

        res.json({
            success: true,
            message: "Product updated successfully",
            data: product,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
});

// DELETE
router.delete("/:id", async (req, res) => {
    try {
        const existing = await prisma.product.findUnique({
            where: { id: req.params.id },
        });

        if (!existing) {
            return res
                .status(404)
                .json({ success: false, message: "Product not found" });
        }

        const product = await prisma.product.delete({
            where: { id: req.params.id },
        });

        res.json({
            success: true,
            message: "Product deleted successfully",
            data: product,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
});


export default router;