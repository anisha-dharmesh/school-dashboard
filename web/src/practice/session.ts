// Session mechanics that don't depend on the UI: drawing questions, checking
// an answer, and turning answers into readable text.
import type { Answer, PracticeItem, PracticeResult, Question } from "./types";

/** Uniform random order, so a session isn't the textbook order every time. */
export function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** A random selection of `count` questions (0 = all of them), no repeats. */
function pick(items: PracticeItem[], count: number): PracticeItem[] {
  const all = shuffled(items);
  return count > 0 ? all.slice(0, count) : all;
}

/**
 * The chosen questions, ready for a session. Every question that supports it
 * (see `Question.regenerate`) gets fresh numbers each time; a worded problem
 * has no `regenerate` and comes through unchanged.
 */
export function drawQueue(items: PracticeItem[], count: number): PracticeItem[] {
  // Generated questions (grammar) can land on the same sentence twice by
  // chance -- retry a few times so a session doesn't repeat itself.
  const seen = new Set<string>();
  return pick(items, count).map((item) => {
    let question = item.question;
    for (let tries = 0; question.regenerate && tries < 8; tries++) {
      question = question.regenerate();
      if (!seen.has(question.prompt)) break;
    }
    seen.add(question.prompt);
    return question === item.question ? item : { ...item, question };
  });
}

/**
 * The student's raw input: one string per box for a numeric answer, or the
 * chosen option's index (as a string) for a choice.
 */
export type Response = string[];

export function hasResponse(response: Response): boolean {
  return response.some((r) => r.trim() !== "");
}

/** Ready to check: a fraction needs both boxes filled, anything else just one. */
export function canCheck(answer: Answer, response: Response): boolean {
  return answer.kind === "fraction" ? response.every((r) => r.trim() !== "") : hasResponse(response);
}

export function isCorrect(answer: Answer, response: Response): boolean {
  if (answer.kind === "choice") return Number(response[0]) === answer.correct;
  if (answer.kind === "fraction") return Number(response[0]?.trim()) === answer.numerator && Number(response[1]?.trim()) === answer.denominator;
  return answer.parts.every((part, i) => Number(response[i]?.trim() || "0") === part.value);
}

function joinParts(parts: { unit: string; value: number }[], labelled = false): string {
  if (labelled) return parts.map((p) => `${p.unit} ${p.value}`).join(", ");
  const shown = parts.filter((p) => p.value > 0);
  const use = shown.length ? shown : parts.slice(-1).map((p) => ({ ...p, value: 0 }));
  return use.map((p) => `${p.value} ${p.unit}`).join(" ");
}

export function formatCorrect(answer: Answer): string {
  if (answer.kind === "choice") return answer.options[answer.correct];
  if (answer.kind === "fraction") return `${answer.numerator}/${answer.denominator}`;
  return joinParts(answer.parts, answer.labelled);
}

export function formatResponse(answer: Answer, response: Response): string {
  if (answer.kind === "choice") return answer.options[Number(response[0])] ?? "";
  if (answer.kind === "fraction") return `${response[0]?.trim() || "?"}/${response[1]?.trim() || "?"}`;
  return joinParts(
    answer.parts.map((part, i) => ({ unit: part.unit, value: Number(response[i]?.trim() || "0") })),
    answer.labelled,
  );
}

export function toResult(item: PracticeItem, response: Response): PracticeResult {
  const { question } = item;
  return {
    uid: item.uid,
    exerciseTitle: item.exerciseTitle,
    instruction: question.instruction,
    prompt: question.prompt,
    figure: question.figure,
    given: formatResponse(question.answer, response),
    correct: formatCorrect(question.answer),
    ok: isCorrect(question.answer, response),
    solution: question.solution,
  };
}

export const emptyResponse = (q: Question): Response =>
  q.answer.kind === "choice" ? [""] : q.answer.kind === "fraction" ? ["", ""] : q.answer.parts.map(() => "");
