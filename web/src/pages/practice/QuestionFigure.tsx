import { cn } from "cn";
import FractionCollection from "../../components/fractions/FractionCollection";
import FractionShape from "../../components/fractions/FractionShape";
import type { Figure } from "../../practice/types";

/** The picture a question refers to: a cut-up shape or a collection of things. */
export default function QuestionFigure({ figure, small = false }: { figure: Figure; small?: boolean }) {
  if (figure.kind === "shape") {
    return <FractionShape shape={figure.shape} parts={figure.parts} shaded={figure.shaded} className={cn("self-start", small ? "w-20" : "w-44")} />;
  }
  return <FractionCollection item={figure.item} total={figure.total} coloured={figure.coloured} groups={figure.groups} className={cn(small && "origin-top-left scale-75")} />;
}
