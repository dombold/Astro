-- AlterTable
ALTER TABLE "Shoot" ADD COLUMN     "seestarKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Shoot_seestarKey_key" ON "Shoot"("seestarKey");
