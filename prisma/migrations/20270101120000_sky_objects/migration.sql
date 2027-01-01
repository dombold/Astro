-- AlterTable
ALTER TABLE "Photo" ADD COLUMN     "objectId" TEXT,
ADD COLUMN     "takenOn" DATE,
ALTER COLUMN "shootId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "SkyObject" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SkyObject_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SkyObject_key_key" ON "SkyObject"("key");

-- CreateIndex
CREATE INDEX "Photo_objectId_kind_completedAt_idx" ON "Photo"("objectId", "kind", "completedAt");

-- AddForeignKey
ALTER TABLE "Photo" ADD CONSTRAINT "Photo_objectId_fkey" FOREIGN KEY ("objectId") REFERENCES "SkyObject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Each file belongs to exactly one of an object or a shoot
ALTER TABLE "Photo" ADD CONSTRAINT "Photo_one_parent" CHECK (("objectId" IS NULL) <> ("shootId" IS NULL));
