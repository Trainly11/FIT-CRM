CREATE TABLE "program_templates" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "program_templates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "program_template_days" (
    "id" SERIAL NOT NULL,
    "templateId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "program_template_days_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "program_template_exercises" (
    "id" SERIAL NOT NULL,
    "templateDayId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "sets" INTEGER NOT NULL DEFAULT 0,
    "reps" TEXT,
    "weight" TEXT,
    "rest" TEXT,
    "notes" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "program_template_exercises_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "program_templates_userId_createdAt_idx" ON "program_templates"("userId", "createdAt");
CREATE INDEX "program_template_days_templateId_order_idx" ON "program_template_days"("templateId", "order");
CREATE INDEX "program_template_exercises_templateDayId_order_idx" ON "program_template_exercises"("templateDayId", "order");

ALTER TABLE "program_templates" ADD CONSTRAINT "program_templates_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "program_template_days" ADD CONSTRAINT "program_template_days_templateId_fkey"
    FOREIGN KEY ("templateId") REFERENCES "program_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "program_template_exercises" ADD CONSTRAINT "program_template_exercises_templateDayId_fkey"
    FOREIGN KEY ("templateDayId") REFERENCES "program_template_days"("id") ON DELETE CASCADE ON UPDATE CASCADE;
