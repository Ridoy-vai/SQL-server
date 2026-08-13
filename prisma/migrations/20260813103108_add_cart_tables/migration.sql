/*
  Warnings:

  - You are about to drop the `Cart` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `CartItem` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "Cart" DROP CONSTRAINT "Cart_userId_fkey";

-- DropForeignKey
ALTER TABLE "CartItem" DROP CONSTRAINT "CartItem_cartId_fkey";

-- DropForeignKey
ALTER TABLE "CartItem" DROP CONSTRAINT "CartItem_productId_fkey";

-- DropTable
DROP TABLE "Cart";

-- DropTable
DROP TABLE "CartItem";

-- CreateTable
CREATE TABLE "cart-table" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cart-table_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cart-item-table" (
    "id" TEXT NOT NULL,
    "cartId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cart-item-table_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cart-table_userId_key" ON "cart-table"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "cart-item-table_cartId_productId_key" ON "cart-item-table"("cartId", "productId");

-- AddForeignKey
ALTER TABLE "cart-table" ADD CONSTRAINT "cart-table_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user-table"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cart-item-table" ADD CONSTRAINT "cart-item-table_cartId_fkey" FOREIGN KEY ("cartId") REFERENCES "cart-table"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cart-item-table" ADD CONSTRAINT "cart-item-table_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product-table"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
