/*
  Warnings:

  - Made the column `unit` on table `product-table` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "product-table" ALTER COLUMN "unit" SET NOT NULL;
