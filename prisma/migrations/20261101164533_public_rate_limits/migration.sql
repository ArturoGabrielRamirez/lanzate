-- CreateTable
CREATE TABLE "public_rate_limits" (
    "scope" TEXT NOT NULL,
    "key_hash" TEXT NOT NULL,
    "window_start" TIMESTAMP(3) NOT NULL,
    "hits" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "public_rate_limits_pkey" PRIMARY KEY ("scope","key_hash","window_start")
);

-- CreateIndex
CREATE INDEX "public_rate_limits_window_start_idx" ON "public_rate_limits"("window_start");
