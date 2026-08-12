-- CreateEnum
CREATE TYPE "Userrole" AS ENUM ('user', 'admin', 'manager');

-- CreateTable
CREATE TABLE "user-table" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" "Userrole" NOT NULL DEFAULT 'user',
    "avatar" TEXT,

    CONSTRAINT "user-table_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user-table_email_key" ON "user-table"("email");
