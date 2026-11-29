-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "carrier" VARCHAR(100),
ADD COLUMN     "delivered_at" TIMESTAMPTZ(3),
ADD COLUMN     "estimated_delivery_at" TIMESTAMPTZ(3),
ADD COLUMN     "shipped_at" TIMESTAMPTZ(3),
ADD COLUMN     "tracking_number" VARCHAR(100),
ADD COLUMN     "tracking_url" TEXT;
