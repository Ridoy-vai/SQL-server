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

const VALID_SORTS = [
    "newest",
    "oldest",
    "priceLowHigh",
    "priceHighLow",
    "topSelling",
    "nameAZ",
    "nameZA",
];

/**
 * MASTER GET ALL
 * Supports (all optional, combine as many as you want):
 *   ?category=vegetables
 *   ?unit=kg
 *   ?search=আলু
 *   ?minPrice=20&maxPrice=200
 *   ?inStock=true
 *   ?sort=newest | oldest | priceLowHigh | priceHighLow | topSelling | nameAZ | nameZA
 *   ?page=1&limit=20
 *
 * Always returns: { success, message, data, meta: {total,page,limit,totalPages}, filters: {priceRange, categories} }
 * `filters` reflects the full catalog (ignoring the current filters) so the UI can build
 * sliders/chips without a separate request.
 */
router.get("/", async (req, res) => {
    try {
        const {
            category,
            unit,
            search,
            minPrice,
            maxPrice,
            inStock,
            sort = "newest",
            page = "1",
            limit = "20",
        } = req.query;

        if (category && category !== "all" && !VALID_CATEGORIES.includes(String(category))) {
            return res
                .status(400)
                .json({ success: false, message: "সঠিক ক্যাটাগরি নির্বাচন করুন" });
        }

        if (unit && !VALID_UNITS.includes(String(unit))) {
            return res
                .status(400)
                .json({ success: false, message: "সঠিক একক নির্বাচন করুন" });
        }

        if (sort && !VALID_SORTS.includes(String(sort))) {
            return res
                .status(400)
                .json({ success: false, message: "সঠিক sort নির্বাচন করুন" });
        }

        const where = {};

        if (category && category !== "all") {
            where.category = String(category);
        }

        if (unit) {
            where.unit = String(unit);
        }

        if (search) {
            where.name = { contains: String(search), mode: "insensitive" };
        }

        if (minPrice !== undefined || maxPrice !== undefined) {
            where.price = {};
            if (minPrice !== undefined && !isNaN(Number(minPrice))) {
                where.price.gte = Number(minPrice);
            }
            if (maxPrice !== undefined && !isNaN(Number(maxPrice))) {
                where.price.lte = Number(maxPrice);
            }
        }

        if (inStock === "true") {
            where.stock = { gt: 0 };
        }

        const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 20));

        // Catalog-wide facets (price range + category counts) so the UI can render
        // sliders/chips without a second request. Not affected by current filters.
        const [priceAgg, categoryCounts] = await Promise.all([
            prisma.product.aggregate({
                _min: { price: true },
                _max: { price: true },
            }),
            prisma.product.groupBy({
                by: ["category"],
                _count: { _all: true },
            }),
        ]);

        const facets = {
            priceRange: {
                min: priceAgg._min.price ?? 0,
                max: priceAgg._max.price ?? 0,
            },
            categories: categoryCounts.map((c) => ({
                category: c.category,
                count: c._count._all,
            })),
        };

        // "topSelling" needs sold quantities from OrderItem, which Prisma can't
        // join+sort by directly, so we compute it manually.
        if (sort === "topSelling") {
            const soldMap = await prisma.orderItem.groupBy({
                by: ["productId"],
                _sum: { quantity: true },
            });
            const soldLookup = Object.fromEntries(
                soldMap.map((s) => [s.productId, s._sum.quantity || 0])
            );

            const allMatching = await prisma.product.findMany({ where });
            const withSold = allMatching
                .map((p) => ({ ...p, soldCount: soldLookup[p.id] || 0 }))
                .sort((a, b) => b.soldCount - a.soldCount);

            const total = withSold.length;
            const start = (pageNum - 1) * limitNum;
            const paginated = withSold.slice(start, start + limitNum);

            return res.json({
                success: true,
                message: "Products retrieved successfully",
                data: paginated,
                meta: {
                    total,
                    page: pageNum,
                    limit: limitNum,
                    totalPages: Math.max(1, Math.ceil(total / limitNum)),
                },
                filters: facets,
            });
        }

        let orderBy;
        switch (sort) {
            case "oldest":
                orderBy = { createdAt: "asc" };
                break;
            case "priceLowHigh":
                orderBy = { price: "asc" };
                break;
            case "priceHighLow":
                orderBy = { price: "desc" };
                break;
            case "nameAZ":
                orderBy = { name: "asc" };
                break;
            case "nameZA":
                orderBy = { name: "desc" };
                break;
            default:
                orderBy = { createdAt: "desc" }; // newest
        }

        const [items, total] = await Promise.all([
            prisma.product.findMany({
                where,
                orderBy,
                skip: (pageNum - 1) * limitNum,
                take: limitNum,
            }),
            prisma.product.count({ where }),
        ]);

        res.json({
            success: true,
            message: "Products retrieved successfully",
            data: items,
            meta: {
                total,
                page: pageNum,
                limit: limitNum,
                totalPages: Math.max(1, Math.ceil(total / limitNum)),
            },
            filters: facets,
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