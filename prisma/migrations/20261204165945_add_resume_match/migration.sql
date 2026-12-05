-- CreateEnum
CREATE TYPE "SuggestionSource" AS ENUM ('RULES', 'LLM');

-- CreateEnum
CREATE TYPE "ResumeSource" AS ENUM ('PDF', 'DOCX', 'PASTED');

-- AlterTable
ALTER TABLE "Application" ADD COLUMN     "latestMatchResultId" TEXT;

-- CreateTable
CREATE TABLE "ResumeVersion" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "source" "ResumeSource" NOT NULL DEFAULT 'PASTED',
    "fileName" TEXT,
    "charCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ResumeVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchResult" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "resumeVersionId" TEXT,
    "resumeName" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "skillScore" DOUBLE PRECISION NOT NULL,
    "similarityScore" DOUBLE PRECISION NOT NULL,
    "matchedSkills" TEXT[],
    "missingSkills" TEXT[],
    "suggestions" TEXT[],
    "suggestionsSource" "SuggestionSource" NOT NULL DEFAULT 'RULES',
    "breakdown" JSONB NOT NULL,
    "jobDescription" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MatchResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ResumeVersion_userId_createdAt_idx" ON "ResumeVersion"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ResumeVersion_userId_name_key" ON "ResumeVersion"("userId", "name");

-- CreateIndex
CREATE INDEX "MatchResult_applicationId_createdAt_idx" ON "MatchResult"("applicationId", "createdAt");

-- CreateIndex
CREATE INDEX "MatchResult_resumeVersionId_idx" ON "MatchResult"("resumeVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "Application_latestMatchResultId_key" ON "Application"("latestMatchResultId");

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_latestMatchResultId_fkey" FOREIGN KEY ("latestMatchResultId") REFERENCES "MatchResult"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResumeVersion" ADD CONSTRAINT "ResumeVersion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchResult" ADD CONSTRAINT "MatchResult_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchResult" ADD CONSTRAINT "MatchResult_resumeVersionId_fkey" FOREIGN KEY ("resumeVersionId") REFERENCES "ResumeVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

