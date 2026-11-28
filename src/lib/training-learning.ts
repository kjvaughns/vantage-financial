import { z } from "zod";

export const QUIZ_PASS_PERCENT = 80;
export const quizQuestionSchema = z.object({
  id: z.string().min(1).max(80),
  question: z.string().trim().min(1).max(1000),
  options: z.array(z.string().trim().min(1).max(500)).min(2).max(6),
  correctIndex: z.number().int().min(0),
  explanation: z.string().trim().max(2000),
}).refine(q => q.correctIndex < q.options.length, "Choose a valid correct answer.");
export const quizDefinitionSchema = z.object({
  dayId: z.string().uuid(),
  questions: z.array(quizQuestionSchema).max(10),
  published: z.boolean(),
}).refine(q => !q.published || q.questions.length >= 5, "Published quizzes need 5–10 questions.")
  .refine(q => new Set(q.questions.map(x => x.id)).size === q.questions.length, "Question IDs must be unique.");
export type QuizQuestion = z.infer<typeof quizQuestionSchema>;
export type PublicQuizQuestion = Pick<QuizQuestion, "id" | "question" | "options">;
export type QuizFeedback = QuizQuestion & { chosen: number; correct: boolean };
export type LearningNote = { id: string; ms: number; text: string };

export function gradeTrainingQuiz(questions: QuizQuestion[], answers: number[]) {
  if (questions.length < 5 || questions.length > 10) throw new Error("This quiz is not ready yet.");
  if (answers.length !== questions.length || answers.some((answer, i) => !Number.isInteger(answer) || answer < 0 || answer >= (questions[i]?.options.length ?? 0))) {
    throw new Error("Answer every question before submitting.");
  }
  const results: QuizFeedback[] = questions.map((q, i) => ({ ...q, chosen: answers[i] ?? -1, correct: answers[i] === q.correctIndex }));
  const correct = results.filter(r => r.correct).length;
  return { score: Math.round(correct / questions.length * 100), passed: correct * 100 >= questions.length * QUIZ_PASS_PERCENT, results };
}

export function requiresQuizPass(isRelease: boolean, quizPublished: boolean, passed: boolean) {
  return !isRelease && quizPublished && !passed;
}

export function formatLearningTime(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}