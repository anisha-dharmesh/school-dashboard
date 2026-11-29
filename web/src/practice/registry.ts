// The one place that knows which subjects and chapters exist. To add a
// chapter: create its file under content/<subject>/ and list it here.
import type { Chapter, PracticeItem, Subject } from "./types";
import { division } from "./content/maths/ch01-division";
import { fractions } from "./content/maths/ch02-fractions";
import { measurement } from "./content/maths/ch09-measurement";
import { englishGrammar } from "./content/english/grammar";
import { hindiGrammar } from "./content/hindi/vyakaran";
import { marathiGrammar } from "./content/marathi/vyakaran";

export const SUBJECTS: Subject[] = [
  {
    id: "maths",
    name: "Maths",
    chapters: [division, fractions, measurement],
  },
  { id: "english", name: "English Grammar", chapters: englishGrammar },
  { id: "hindi", name: "हिंदी व्याकरण (Hindi)", chapters: hindiGrammar },
  { id: "marathi", name: "मराठी व्याकरण (Marathi)", chapters: marathiGrammar },
];

export function findSubject(id: string): Subject | undefined {
  return SUBJECTS.find((s) => s.id === id);
}

export function findChapter(subject: Subject | undefined, id: string): Chapter | undefined {
  return subject?.chapters.find((c) => c.id === id);
}

/** Every question in the chosen exercises, tagged with where it came from. */
export function collectItems(subject: Subject, chapter: Chapter, exerciseIds: string[]): PracticeItem[] {
  return chapter.exercises
    .filter((e) => exerciseIds.includes(e.id))
    .flatMap((e) =>
      e.questions.map((question) => ({
        uid: `${subject.id}/${chapter.id}/${e.id}/${question.id}`,
        exerciseId: e.id,
        exerciseTitle: e.title,
        question,
      })),
    );
}
