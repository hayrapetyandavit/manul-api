-- AlterTable
ALTER TABLE "sitter_profiles" ADD COLUMN     "givesMedication" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "photos" (
    "id" TEXT NOT NULL,
    "petId" INTEGER,
    "sitterProfileId" INTEGER,
    "contentType" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "photos_petId_key" ON "photos"("petId");

-- CreateIndex
CREATE INDEX "photos_sitterProfileId_idx" ON "photos"("sitterProfileId");

-- AddForeignKey
ALTER TABLE "photos" ADD CONSTRAINT "photos_petId_fkey" FOREIGN KEY ("petId") REFERENCES "pets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photos" ADD CONSTRAINT "photos_sitterProfileId_fkey" FOREIGN KEY ("sitterProfileId") REFERENCES "sitter_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A photo belongs to one pet or one sitter profile.
ALTER TABLE "photos" ADD CONSTRAINT "photos_one_subject_check" CHECK (num_nonnulls("petId", "sitterProfileId") = 1);
