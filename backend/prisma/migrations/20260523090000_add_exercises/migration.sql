CREATE TABLE "exercises" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER,
    "name" TEXT NOT NULL,
    "muscleGroup" TEXT,
    "category" TEXT,
    "equipment" TEXT,
    "difficulty" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exercises_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "exercises_userId_name_idx" ON "exercises"("userId", "name");
CREATE INDEX "exercises_isSystem_name_idx" ON "exercises"("isSystem", "name");

ALTER TABLE "exercises" ADD CONSTRAINT "exercises_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
