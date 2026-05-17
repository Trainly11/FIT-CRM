-- Rebuild scheduled_workouts so Prisma maps trainingDayId as BigInt.
-- SQLite keeps integer affinity, but the declared BIGINT type lets Prisma
-- read large Date.now()-based training day ids without Int conversion errors.
PRAGMA foreign_keys=OFF;

CREATE TABLE "new_scheduled_workouts" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "clientId" INTEGER NOT NULL,
    "clientName" TEXT NOT NULL,
    "trainingDayId" BIGINT,
    "trainingDayName" TEXT,
    "date" DATETIME NOT NULL,
    "time" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'scheduled',
    "notes" TEXT,
    "completedAt" DATETIME,
    "chargedSubscription" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "scheduled_workouts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "scheduled_workouts_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

INSERT INTO "new_scheduled_workouts" (
    "id",
    "userId",
    "clientId",
    "clientName",
    "trainingDayId",
    "trainingDayName",
    "date",
    "time",
    "status",
    "notes",
    "completedAt",
    "chargedSubscription",
    "createdAt",
    "updatedAt"
)
SELECT
    "id",
    "userId",
    "clientId",
    "clientName",
    "trainingDayId",
    "trainingDayName",
    "date",
    "time",
    "status",
    "notes",
    "completedAt",
    "chargedSubscription",
    "createdAt",
    "updatedAt"
FROM "scheduled_workouts";

DROP TABLE "scheduled_workouts";
ALTER TABLE "new_scheduled_workouts" RENAME TO "scheduled_workouts";

CREATE INDEX "scheduled_workouts_userId_date_idx" ON "scheduled_workouts"("userId", "date");
CREATE INDEX "scheduled_workouts_clientId_idx" ON "scheduled_workouts"("clientId");

PRAGMA foreign_keys=ON;
