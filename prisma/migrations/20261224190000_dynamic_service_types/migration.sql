-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "role" "UserRole" NOT NULL DEFAULT 'USER';

-- Convert the column in place so existing sitter services keep their type.
ALTER TABLE "sitter_services" ALTER COLUMN "type" TYPE TEXT USING "type"::TEXT;

-- DropEnum
DROP TYPE "ServiceType";

-- CreateTable
CREATE TABLE "service_types" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "overnight" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_types_pkey" PRIMARY KEY ("code")
);

-- The former enum values, with the names the portal already shows.
INSERT INTO "service_types" ("code", "name", "description", "overnight", "sortOrder", "updatedAt") VALUES
    ('WALKING', 'Walking', 'A walk outside the home', false, 10, CURRENT_TIMESTAMP),
    ('DAYCARE', 'Daycare', 'Daytime care at the sitter’s place', false, 20, CURRENT_TIMESTAMP),
    ('HOME_VISIT', 'Home visit', 'A drop-in visit at the owner’s home', false, 30, CURRENT_TIMESTAMP),
    ('OVERNIGHT', 'Overnight', 'Overnight stay, up to a week', true, 40, CURRENT_TIMESTAMP);

-- CreateIndex
CREATE UNIQUE INDEX "service_types_name_key" ON "service_types"("name");

-- CreateIndex
CREATE INDEX "sitter_services_type_idx" ON "sitter_services"("type");

-- AddForeignKey
ALTER TABLE "sitter_services" ADD CONSTRAINT "sitter_services_type_fkey" FOREIGN KEY ("type") REFERENCES "service_types"("code") ON DELETE RESTRICT ON UPDATE RESTRICT;
