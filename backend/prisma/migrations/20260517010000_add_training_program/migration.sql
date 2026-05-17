CREATE TABLE "training_days" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "clientId" INTEGER NOT NULL,
    "legacyId" BIGINT,
    "name" TEXT NOT NULL,
    "notes" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "training_days_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "program_exercises" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "trainingDayId" INTEGER NOT NULL,
    "legacyId" BIGINT,
    "name" TEXT NOT NULL,
    "sets" INTEGER NOT NULL DEFAULT 0,
    "reps" TEXT,
    "weight" TEXT,
    "notes" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "program_exercises_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "training_days_userId_clientId_idx" ON "training_days"("userId", "clientId");
CREATE INDEX "training_days_clientId_idx" ON "training_days"("clientId");
CREATE INDEX "training_days_legacyId_idx" ON "training_days"("legacyId");
CREATE INDEX "program_exercises_userId_trainingDayId_idx" ON "program_exercises"("userId", "trainingDayId");
CREATE INDEX "program_exercises_trainingDayId_idx" ON "program_exercises"("trainingDayId");
CREATE INDEX "program_exercises_legacyId_idx" ON "program_exercises"("legacyId");

ALTER TABLE "training_days" ADD CONSTRAINT "training_days_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "training_days" ADD CONSTRAINT "training_days_clientId_fkey"
    FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "program_exercises" ADD CONSTRAINT "program_exercises_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "program_exercises" ADD CONSTRAINT "program_exercises_trainingDayId_fkey"
    FOREIGN KEY ("trainingDayId") REFERENCES "training_days"("id") ON DELETE CASCADE ON UPDATE CASCADE;
