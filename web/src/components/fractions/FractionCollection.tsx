import { cn } from "cn";

interface Props {
  /** An emoji for one thing in the collection. */
  item: string;
  total: number;
  /** How many are coloured (the first ones, or the first whole groups). */
  coloured: number;
  /** Show the collection split into this many equal groups. */
  groups?: number;
  className?: string;
}

function Thing({ item, on }: { item: string; on: boolean }) {
  return (
    <span className={cn("text-2xl leading-none transition-all duration-200 sm:text-3xl", !on && "opacity-25 grayscale")} aria-hidden>
      {item}
    </span>
  );
}

/** A row (or equal groups) of things, some coloured and the rest faded. */
export default function FractionCollection({ item, total, coloured, groups, className }: Props) {
  const label = `${total} things, ${coloured} coloured${groups ? `, in ${groups} equal groups` : ""}`;
  if (!groups || groups < 2 || total % groups !== 0) {
    return (
      <div className={cn("flex flex-wrap gap-1.5", className)} role="img" aria-label={label}>
        {Array.from({ length: total }, (_, i) => (
          <Thing key={i} item={item} on={i < coloured} />
        ))}
      </div>
    );
  }
  const per = total / groups;
  return (
    <div className={cn("flex flex-wrap gap-2", className)} role="img" aria-label={label}>
      {Array.from({ length: groups }, (_, g) => {
        const on = (g + 1) * per <= coloured;
        return (
          <div
            key={g}
            className={cn("flex max-w-[12rem] flex-wrap gap-1 rounded-lg border-2 border-dashed p-2", on ? "border-amber-500 bg-amber-500/10" : "border-border")}
          >
            {Array.from({ length: per }, (_, i) => (
              <Thing key={i} item={item} on={g * per + i < coloured} />
            ))}
          </div>
        );
      })}
    </div>
  );
}
