-- Extend the existing client subscription fields into flexible packages.
ALTER TABLE "clients"
ADD COLUMN "packageType" TEXT NOT NULL DEFAULT 'sessions_period',
ADD COLUMN "packageTitle" TEXT,
ADD COLUMN "totalSessions" INTEGER,
ADD COLUMN "remainingSessions" INTEGER,
ADD COLUMN "packageStartDate" TIMESTAMP(3),
ADD COLUMN "packageEndDate" TIMESTAMP(3),
ADD COLUMN "packagePrice" DOUBLE PRECISION,
ADD COLUMN "packageNotes" TEXT;

-- Preserve existing subscription data as the initial package data.
UPDATE "clients"
SET
  "packageType" = CASE
    WHEN "trainingsTotal" > 0 AND "subscriptionEnd" IS NOT NULL THEN 'sessions_period'
    WHEN "trainingsTotal" > 0 THEN 'sessions'
    WHEN "subscriptionEnd" IS NOT NULL THEN 'period'
    ELSE 'sessions_period'
  END,
  "packageTitle" = "subscriptionTitle",
  "totalSessions" = CASE
    WHEN "trainingsTotal" > 0 THEN "trainingsTotal"
    ELSE NULL
  END,
  "remainingSessions" = CASE
    WHEN "trainingsTotal" > 0 THEN GREATEST("trainingsLeft", 0)
    ELSE NULL
  END,
  "packageEndDate" = "subscriptionEnd";
