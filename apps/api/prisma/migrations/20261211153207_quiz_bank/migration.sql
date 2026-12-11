-- AlterTable
ALTER TABLE "QuizAttempt" ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "details" JSONB,
ADD COLUMN     "difficulty" TEXT NOT NULL DEFAULT 'intermediate',
ADD COLUMN     "questionIds" JSONB,
ADD COLUMN     "topicKey" TEXT NOT NULL DEFAULT '',
ALTER COLUMN "score" SET DEFAULT 0;

-- CreateTable
CREATE TABLE "QuizQuestion" (
    "id" TEXT NOT NULL,
    "topicKey" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "options" JSONB NOT NULL,
    "answer" INTEGER NOT NULL,
    "explanation" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'ai',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuizQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TopicReview" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "topicKey" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "intervalDays" INTEGER NOT NULL DEFAULT 1,
    "streak" INTEGER NOT NULL DEFAULT 0,
    "lastScorePct" INTEGER NOT NULL DEFAULT 0,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TopicReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "QuizQuestion_topicKey_difficulty_idx" ON "QuizQuestion"("topicKey", "difficulty");

-- CreateIndex
CREATE UNIQUE INDEX "QuizQuestion_topicKey_difficulty_question_key" ON "QuizQuestion"("topicKey", "difficulty", "question");

-- CreateIndex
CREATE INDEX "TopicReview_userId_dueAt_idx" ON "TopicReview"("userId", "dueAt");

-- CreateIndex
CREATE UNIQUE INDEX "TopicReview_userId_topicKey_key" ON "TopicReview"("userId", "topicKey");

-- CreateIndex
CREATE INDEX "QuizAttempt_userId_topicKey_completedAt_idx" ON "QuizAttempt"("userId", "topicKey", "completedAt");

-- AddForeignKey
ALTER TABLE "TopicReview" ADD CONSTRAINT "TopicReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
