// The fractions Class 3 learns: only these five, never a fraction bigger than
// a whole (no 4/3) and not 2/4 either -- the chapter doesn't cover it.

export type Frac = [numerator: number, denominator: number];

export const CHAPTER_FRACTIONS: Frac[] = [
  [1, 2],
  [1, 3],
  [2, 3],
  [1, 4],
  [3, 4],
];

export const DENOMINATORS = [2, 3, 4];

export const isAllowed = (n: number, d: number) => CHAPTER_FRACTIONS.some(([a, b]) => a === n && b === d);

/** Numerators that make an allowed fraction with denominator `d`. */
export const numeratorsFor = (d: number) => CHAPTER_FRACTIONS.filter(([, b]) => b === d).map(([a]) => a);

const NAMES: Record<string, string> = {
  "1/2": "one-half",
  "1/3": "one-third",
  "2/3": "two-thirds",
  "1/4": "one-fourth",
  "3/4": "three-fourths",
};

/** "two-thirds", or "5/8" for a fraction without a word name here. */
export const fracName = (n: number, d: number) => NAMES[`${n}/${d}`] ?? `${n}/${d}`;

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
export const numberWord = (n: number) => WORDS[n] ?? String(n);
