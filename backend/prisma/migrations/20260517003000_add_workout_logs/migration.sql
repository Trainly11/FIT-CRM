CREATE TABLE "workout_logs" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "clientId" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "trainingDayId" BIGINT,
    "trainingDayName" TEXT,
    "notes" TEXT,
    "exercises" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workout_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "workout_logs_userId_date_idx" ON "workout_logs"("userId", "date");
CREATE INDEX "workout_logs_clientId_idx" ON "workout_logs"("clientId");

ALTER TABLE "workout_logs" ADD CONSTRAINT "workout_logs_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "workout_logs" ADD CONSTRAINT "workout_logs_clientId_fkey"
    FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
