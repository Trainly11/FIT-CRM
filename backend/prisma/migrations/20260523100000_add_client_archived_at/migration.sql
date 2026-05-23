ALTER TABLE "clients" ADD COLUMN "archivedAt" TIMESTAMP(3);

CREATE INDEX "clients_userId_archivedAt_idx" ON "clients"("userId", "archivedAt");
