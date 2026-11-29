// Fraction question builders. Like measure.ts, each builder works out the
// answer and the worked solution from the same numbers, so they can't disagree.
import { CHAPTER_FRACTIONS, fracName } from "../fractions/fractions";
import { SIM_SHAPES, shapeName, type ShapeId } from "../fractions/geometry";
import type { Question } from "./types";

type F = [number, number];
const s = ([n, d]: F) => `${n}/${d}`;
const value = ([n, d]: F) => n / d;
const pickOne = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)];
const randInt = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1));
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const isAre = (n: number) => (n === 1 ? "is" : "are");

/** A stable pseudo-random order for a question's options, so the right one isn't always first. */
function seededOrder<T>(id: string, items: T[]): T[] {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const CHAPTER_OPTIONS = CHAPTER_FRACTIONS.map(s);

/** "What fraction of the hexagon is coloured?" -- picks from the five chapter fractions. New numbers = a new shape and fraction. */
export function whatFraction(id: string, shape: ShapeId, n: number, d: number): Question {
  const name = shapeName(shape);
  return {
    id,
    instruction: "Look at the picture",
    prompt: `What fraction of the ${name} is coloured?`,
    figure: { kind: "shape", shape, parts: d, shaded: n },
    answer: { kind: "choice", options: CHAPTER_OPTIONS, correct: CHAPTER_OPTIONS.indexOf(`${n}/${d}`) },
    solution: [
      `The ${name} is cut into ${d} equal parts, and ${n} of them ${isAre(n)} coloured.`,
      `Fraction = coloured parts / total parts = ${n}/${d} (${fracName(n, d)})`,
    ],
    regenerate: () => {
      const [n2, d2] = pickOne(CHAPTER_FRACTIONS);
      return whatFraction(id, pickOne(SIM_SHAPES).id, n2, d2);
    },
  };
}

/** Type the fraction for the shaded parts of a shape (Exercise 2's table). */
export function readFraction(id: string, shape: ShapeId, parts: number, shaded: number): Question {
  return {
    id,
    instruction: "Write the fraction for the shaded parts",
    prompt: `What fraction of the ${shapeName(shape)} is shaded?`,
    figure: { kind: "shape", shape, parts, shaded },
    answer: { kind: "fraction", numerator: shaded, denominator: parts },
    solution: [`Shaded parts (numerator) = ${shaded}`, `Total parts (denominator) = ${parts}`, `Fraction = ${shaded}/${parts}`],
  };
}

/** Type a fraction answer for a worded question. */
export function typedFraction(id: string, prompt: string, n: number, d: number, solution: string[], instruction = "Write the fraction"): Question {
  return { id, instruction, prompt, answer: { kind: "fraction", numerator: n, denominator: d }, solution };
}

/** "What fraction of the butterflies are coloured?" with the textbook's three options. */
export function collectionChoice(id: string, item: string, things: string, total: number, coloured: number, options: string[]): Question {
  return {
    id,
    instruction: "Choose the correct fraction for the coloured pictures",
    prompt: `What fraction of the ${things} are coloured?`,
    figure: { kind: "collection", item, total, coloured },
    answer: { kind: "choice", options, correct: options.indexOf(`${coloured}/${total}`) },
    solution: [`There are ${total} ${things} in all, and ${coloured} ${isAre(coloured)} coloured.`, `Fraction = coloured / total = ${coloured}/${total}`],
  };
}

/** The textbook's way of working out n/d of a number. */
export function fractionOfSteps(n: number, d: number, total: number): string[] {
  const ans = (n * total) / d;
  const name = cap(fracName(n, d));
  if (n === 1) return [`To find ${fracName(n, d)}, divide by ${d}.`, `${name} of ${total} = ${total} ÷ ${d} = ${ans}`];
  return [`To find ${fracName(n, d)}, multiply by ${n} and then divide by ${d}.`, `${name} of ${total} = (${n} × ${total}) ÷ ${d} = ${n * total} ÷ ${d} = ${ans}`];
}

/** "Find two-thirds of the 15 toffees." Shows the collection; new numbers = a new total that still splits evenly. */
export function fractionOf(id: string, n: number, d: number, total: number, item: string, things: string): Question {
  const ans = (n * total) / d;
  return {
    id,
    instruction: `Find ${fracName(n, d)} of the collection`,
    prompt: `${cap(fracName(n, d))} of ${total} ${things} = ?`,
    figure: { kind: "collection", item, total, coloured: total },
    answer: { kind: "parts", parts: [{ unit: things, value: ans }] },
    solution: fractionOfSteps(n, d, total),
    regenerate: () => {
      const k = total / d;
      let k2 = k;
      while (k2 === k) k2 = randInt(Math.max(2, k - 2), Math.min(8, k + 2));
      return fractionOf(id, n, d, d * k2, item, things);
    },
  };
}

/** A worded "fraction of a number" problem; `lead`/`tail` add steps before or after the main working. */
export function wordFractionOf(
  id: string,
  prompt: string,
  n: number,
  d: number,
  total: number,
  unit: string,
  opts: { answer?: number; lead?: string[]; tail?: string[] } = {},
): Question {
  const steps = [`${n}/${d} of ${total} = ${n === 1 ? `${total} ÷ ${d}` : `(${n} × ${total}) ÷ ${d} = ${n * total} ÷ ${d}`} = ${(n * total) / d}`];
  return {
    id,
    prompt,
    answer: { kind: "parts", parts: [{ unit, value: opts.answer ?? (n * total) / d }] },
    solution: [...(opts.lead ?? []), ...steps, ...(opts.tail ?? [])],
  };
}

const SIGNS = [">", "<", "="];

function compareSteps(a: F, b: F): { sign: string; steps: string[] } {
  const sign = value(a) > value(b) ? ">" : value(a) < value(b) ? "<" : "=";
  const res = `So, ${s(a)} ${sign} ${s(b)}`;
  if (a[0] === b[0] && a[1] === b[1]) return { sign, steps: ["Both fractions are exactly the same.", res] };
  if (a[1] === b[1])
    return { sign, steps: [`The denominators are the same (${a[1]}), so the fraction with the greater numerator is greater.`, `${a[0]} ${a[0] > b[0] ? ">" : "<"} ${b[0]}`, res] };
  return {
    sign,
    steps: [`The numerators are the same (${a[0]}), so the fraction with the smaller denominator is greater.`, `${a[1]} ${a[1] < b[1] ? "<" : ">"} ${b[1]}`, res],
  };
}

/** "11/15 ☐ 9/15": pick >, < or =. Only same-numerator or same-denominator pairs, like the chapter. */
export function compare(id: string, a: F, b: F): Question {
  const { sign, steps } = compareSteps(a, b);
  const question: Question = {
    id,
    instruction: "Use the correct sign >, < or =",
    prompt: `${s(a)}  ☐  ${s(b)}`,
    answer: { kind: "choice", options: SIGNS, correct: SIGNS.indexOf(sign) },
    solution: steps,
  };
  if (sign !== "=") {
    question.regenerate = () => {
      if (a[1] === b[1]) {
        const d = randInt(5, 15);
        const x = randInt(1, d - 1);
        let y = x;
        while (y === x) y = randInt(1, d - 1);
        return compare(id, [x, d], [y, d]);
      }
      const n = randInt(1, 9);
      const x = randInt(n + 1, n + 10);
      let y = x;
      while (y === x) y = randInt(n + 1, n + 10);
      return compare(id, [n, x], [n, y]);
    };
  }
  return question;
}

const why = (fs: F[]) =>
  fs.every((f) => f[1] === fs[0][1])
    ? "The denominators are all the same, so compare the numerators: a greater numerator means a greater fraction."
    : "The numerators are all the same, so compare the denominators: a smaller denominator means a greater fraction.";

/** Pick the greatest or smallest of a few fractions, options in the textbook's order. */
export function extreme(id: string, fs: F[], which: "greatest" | "smallest"): Question {
  const sorted = [...fs].sort((p, q) => value(p) - value(q));
  const best = which === "greatest" ? sorted[sorted.length - 1] : sorted[0];
  return {
    id,
    instruction: "Choose the correct option",
    prompt: `Which of these is the ${which}?`,
    answer: { kind: "choice", options: fs.map(s), correct: fs.indexOf(best) },
    solution: [why(fs), `${which === "greatest" ? "Greatest" : "Smallest"}: ${s(best)}`],
  };
}

/** Arrange fractions in ascending or descending order, as a choice between orderings. */
export function order(id: string, fs: F[], dir: "ascending" | "descending"): Question {
  const asc = [...fs].sort((p, q) => value(p) - value(q));
  const right = dir === "ascending" ? asc : [...asc].reverse();
  const join = (xs: F[]) => xs.map(s).join(", ");
  const swapped = [...right];
  [swapped[1], swapped[2]] = [swapped[2], swapped[1]];
  const candidates = [join(right), join([...right].reverse()), join(fs), join(swapped)];
  const options = seededOrder(id, [...new Set(candidates)]);
  return {
    id,
    instruction: `Arrange in ${dir} order${dir === "ascending" ? " (smallest first)" : " (greatest first)"}`,
    prompt: join(fs),
    answer: { kind: "choice", options, correct: options.indexOf(join(right)) },
    solution: [why(fs), `${cap(dir)} order: ${join(right)}`],
  };
}
