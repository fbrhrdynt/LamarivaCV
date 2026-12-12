
-- AlterTable
ALTER TABLE "Application" ADD COLUMN     "history" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "interviewDate" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Job" ADD COLUMN     "canonicalKey" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "category" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "city" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "countryRestrictions" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "remoteScope" TEXT NOT NULL DEFAULT 'Unknown',
ADD COLUMN     "requirements" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "salaryMax" DOUBLE PRECISION,
ADD COLUMN     "salaryMin" DOUBLE PRECISION,
ADD COLUMN     "salaryPeriod" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "sourceUrl" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "timezoneRequirements" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "JobProvider" ADD COLUMN     "credentials" TEXT,
ADD COLUMN     "failures" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "health" TEXT NOT NULL DEFAULT 'Never tested',
ADD COLUMN     "importedCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lastFailedAt" TIMESTAMP(3),
ADD COLUMN     "nextAttemptAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "SavedJob" ADD COLUMN     "notes" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'Interested',
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];




-- CreateTable
CREATE TABLE "JobSyncRun" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "JobSyncRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobPreference" (
    "userId" TEXT NOT NULL,
    "defaultCvId" TEXT,
    "defaultLetterId" TEXT,
    "categories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "location" TEXT NOT NULL DEFAULT '',
    "arrangement" TEXT NOT NULL DEFAULT '',
    "alertFrequency" TEXT NOT NULL DEFAULT 'off',
    "searches" JSONB NOT NULL DEFAULT '[]',
    "lastDigestAt" TIMESTAMP(3),

    CONSTRAINT "JobPreference_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "JobAlert" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "read" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "JobAlert_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JobSyncRun_providerId_startedAt_idx" ON "JobSyncRun"("providerId", "startedAt");

-- CreateIndex
CREATE INDEX "JobPreference_alertFrequency_idx" ON "JobPreference"("alertFrequency");

-- CreateIndex
CREATE INDEX "JobAlert_userId_createdAt_idx" ON "JobAlert"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "JobAlert_userId_jobId_key" ON "JobAlert"("userId", "jobId");

-- CreateIndex
CREATE INDEX "Job_active_country_arrangement_idx" ON "Job"("active", "country", "arrangement");

-- CreateIndex
CREATE INDEX "Job_canonicalKey_idx" ON "Job"("canonicalKey");

-- CreateIndex
CREATE INDEX "Job_active_category_idx" ON "Job"("active", "category");

-- AddForeignKey
ALTER TABLE "JobSyncRun" ADD CONSTRAINT "JobSyncRun_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "JobProvider"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "JobPreference" ADD CONSTRAINT "JobPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE;
ALTER TABLE "JobAlert" ADD CONSTRAINT "JobAlert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE;
ALTER TABLE "JobAlert" ADD CONSTRAINT "JobAlert_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE;
