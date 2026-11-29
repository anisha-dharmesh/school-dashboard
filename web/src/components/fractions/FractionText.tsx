import { cn } from "cn";

/** A fraction written the textbook way: numerator over a bar over denominator. */
export default function FractionText({ numerator, denominator, className }: { numerator: number | string; denominator: number | string; className?: string }) {
  return (
    <span className={cn("inline-flex flex-col items-center align-middle leading-none tabular-nums", className)} aria-label={`${numerator} over ${denominator}`}>
      <span className="px-[0.15em]">{numerator}</span>
      <span className="my-[0.08em] h-[0.08em] min-h-0.5 w-full rounded bg-current" />
      <span className="px-[0.15em]">{denominator}</span>
    </span>
  );
}
