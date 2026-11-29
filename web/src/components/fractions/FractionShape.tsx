import { useId } from "react";
import { cn } from "cn";
import { layout, shapeName, type ShapeId } from "../../fractions/geometry";

interface Props {
  shape: ShapeId;
  parts: number;
  /** How many parts are coloured (the first ones), or exactly which. */
  shaded: number | boolean[];
  /** Makes each part tappable. */
  onToggle?: (index: number) => void;
  className?: string;
  /** Fill for coloured parts. */
  color?: string;
}

/** A shape cut into equal parts, some of them coloured. */
export default function FractionShape({ shape, parts, shaded, onToggle, className, color = "var(--fraction-fill, #f59e0b)" }: Props) {
  const uid = useId().replace(/:/g, "");
  const l = layout(shape, parts);
  const isOn = (i: number) => (typeof shaded === "number" ? i < shaded : Boolean(shaded[i]));
  const count = typeof shaded === "number" ? shaded : shaded.filter(Boolean).length;

  return (
    <svg
      viewBox="0 0 200 200"
      className={cn("h-auto w-full select-none", className)}
      role="img"
      aria-label={`A ${shapeName(shape)} cut into ${parts} equal parts, ${count} coloured`}
    >
      <defs>
        <clipPath id={`${uid}-o`}>
          <path d={l.outline} />
        </clipPath>
        {l.parts.map((p, i) =>
          p.clip ? (
            <clipPath key={i} id={`${uid}-p${i}`}>
              <path d={p.clip} />
            </clipPath>
          ) : null,
        )}
      </defs>
      {l.parts.map((p, i) => (
        <path
          key={i}
          d={p.d}
          clipPath={p.clip ? `url(#${uid}-p${i})` : undefined}
          fill={isOn(i) ? color : "var(--background, #fff)"}
          className={cn("transition-[fill] duration-200", onToggle && "cursor-pointer hover:opacity-80")}
          onClick={onToggle ? () => onToggle(i) : undefined}
          role={onToggle ? "button" : undefined}
          aria-label={onToggle ? `Part ${i + 1}${isOn(i) ? ", coloured" : ""}` : undefined}
        />
      ))}
      {l.cuts && <path d={l.cuts} clipPath={`url(#${uid}-o)`} fill="none" stroke="currentColor" strokeWidth={2.5} pointerEvents="none" />}
      <path d={l.outline} fill="none" stroke="currentColor" strokeWidth={3} strokeLinejoin="round" pointerEvents="none" />
      {l.decoration && <path d={l.decoration} fill="#facc15" stroke="currentColor" strokeWidth={2} pointerEvents="none" />}
    </svg>
  );
}
