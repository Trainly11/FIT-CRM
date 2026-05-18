CREATE TABLE "read_reminders" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "reminderId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "read_reminders_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "read_reminders_userId_reminderId_key" ON "read_reminders"("userId", "reminderId");
CREATE INDEX "read_reminders_userId_idx" ON "read_reminders"("userId");

ALTER TABLE "read_reminders" ADD CONSTRAINT "read_reminders_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
