CREATE TABLE "workout_logs" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "clientId" INTEGER NOT NULL,
    "date" DATETIME NOT NULL,
    "trainingDayId" BIGINT,
    "trainingDayName" TEXT,
    "notes" TEXT,
    "exercises" JSONB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "workout_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "workout_logs_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "workout_logs_userId_date_idx" ON "workout_logs"("userId", "date");
CREATE INDEX "workout_logs_clientId_idx" ON "workout_logs"("clientId");
