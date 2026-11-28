import { describe, expect, it } from "vitest";
import { gradeTrainingQuiz, quizDefinitionSchema, requiresQuizPass } from "./training-learning";
const questions = Array.from({ length: 5 }, (_, i) => ({ id: String(i), question: "Test understanding", options: ["Correct", "Wrong"], correctIndex: 0, explanation: "Reason" }));
describe("daily knowledge checks", () => {
  it("passes at exactly 80 percent", () => { expect(gradeTrainingQuiz(questions, [0, 0, 0, 0, 1])).toMatchObject({ score: 80, passed: true }); });
  it("fails below 80 percent", () => { expect(gradeTrainingQuiz(questions, [0, 0, 0, 1, 1])).toMatchObject({ score: 60, passed: false }); });
  it("allows unlimited retakes without an attempt limit", () => { for (let i = 0; i < 100; i++) expect(gradeTrainingQuiz(questions, [0, 0, 0, 0, 0]).passed).toBe(true); });
  it("requires 5 to 10 questions when publishing", () => {
    const dayId = "209df0df-fb60-4ac3-b993-ad471da3b8ad";
    expect(quizDefinitionSchema.safeParse({ dayId, questions: questions.slice(0, 4), published: true }).success).toBe(false);
    expect(quizDefinitionSchema.safeParse({ dayId, questions, published: true }).success).toBe(true);
    expect(quizDefinitionSchema.safeParse({ dayId, questions: Array.from({ length: 11 }, (_, i) => ({ ...questions[0], id: String(i) })), published: true }).success).toBe(false);
  });
  it("blocks daily homework until the published quiz is passed", () => { expect(requiresQuizPass(false, true, false)).toBe(true); expect(requiresQuizPass(false, true, true)).toBe(false); });
  it("preserves release access and days without quizzes", () => { expect(requiresQuizPass(true, true, false)).toBe(false); expect(requiresQuizPass(false, false, false)).toBe(false); });
  it("rejects missing or invalid answer choices", () => { expect(() => gradeTrainingQuiz(questions, [0])).toThrow(); expect(() => gradeTrainingQuiz(questions, [0, 0, 0, 0, 2])).toThrow(); });
});