import { useState } from "react";
import { track } from "../../lib/analytics";
import { CheckCircle2, Eraser, Shuffle, XCircle } from "lucide-react";
import FractionShape from "../../components/fractions/FractionShape";
import FractionText from "../../components/fractions/FractionText";
import { CHAPTER_FRACTIONS, DENOMINATORS, fracName, isAllowed, numberWord, numeratorsFor } from "../../fractions/fractions";
import { SIM_SHAPES, shapeName, type ShapeId } from "../../fractions/geometry";
import { Alert, AlertDescription, AlertTitle } from "../../components/ui/alert";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Label } from "../../components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "../../components/ui/toggle-group";

type Mode = "show" | "colour";

const plural = (n: number, word: string) => `${numberWord(n)} ${word}${n === 1 ? "" : "s"}`;

export default function ShapesPanel() {
  const [shape, setShape] = useState<ShapeId>("circle");
  const [den, setDen] = useState(3);
  const [num, setNum] = useState(1);
  const [mode, setMode] = useState<Mode>("show");
  const [tapped, setTapped] = useState<boolean[]>([]);
  const [checked, setChecked] = useState(false);

  function reset() {
    setTapped([]);
    setChecked(false);
  }

  function changeDen(d: number) {
    setDen(d);
    if (!isAllowed(num, d)) setNum(numeratorsFor(d)[0]);
    reset();
  }

  function surprise() {
    track("fractions_surprise");
    const [n, d] = CHAPTER_FRACTIONS[Math.floor(Math.random() * CHAPTER_FRACTIONS.length)];
    const others = SIM_SHAPES.filter((s) => s.id !== shape);
    setShape(others[Math.floor(Math.random() * others.length)].id);
    setDen(d);
    setNum(n);
    reset();
  }

  function toggle(i: number) {
    setChecked(false);
    setTapped((cur) => {
      const next = Array.from({ length: den }, (_, j) => Boolean(cur[j]));
      next[i] = !next[i];
      return next;
    });
  }

  const colouredCount = tapped.filter(Boolean).length;
  const name = shapeName(shape);
  const left = den - num;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Make a fraction</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label>1. Pick a shape</Label>
            <div className="grid grid-cols-4 gap-2">
              {SIM_SHAPES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setShape(s.id);
                    reset();
                  }}
                  aria-pressed={shape === s.id}
                  className={
                    "flex flex-col items-center gap-1 rounded-lg border p-1.5 text-[11px] leading-tight transition-colors hover:bg-muted " +
                    (shape === s.id ? "border-primary bg-primary/10 ring-1 ring-primary" : "")
                  }
                >
                  <FractionShape shape={s.id} parts={den} shaded={0} className="w-10" />
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label>2. Cut into equal parts — the denominator</Label>
            <ToggleGroup variant="outline" value={[String(den)]} onValueChange={(v) => v[0] !== undefined && changeDen(Number(v[0]))}>
              {DENOMINATORS.map((d) => (
                <ToggleGroupItem key={d} value={String(d)} className="min-w-12 text-base">
                  {d}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div className="flex flex-col gap-2">
            <Label>3. Parts to colour — the numerator</Label>
            <ToggleGroup
              variant="outline"
              value={[String(num)]}
              onValueChange={(v) => {
                if (v[0] === undefined) return;
                setNum(Number(v[0]));
                reset();
              }}
            >
              {[1, 2, 3].map((n) => (
                <ToggleGroupItem key={n} value={String(n)} disabled={!isAllowed(n, den)} className="min-w-12 text-base">
                  {n}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <p className="text-xs text-muted-foreground">This chapter has only 1/2, 1/3, 2/3, 1/4 and 3/4, so some numbers are switched off.</p>
          </div>

          <div className="flex flex-col gap-2">
            <Label>4. Who colours?</Label>
            <ToggleGroup
              variant="outline"
              value={[mode]}
              onValueChange={(v) => {
                if (v[0] === undefined) return;
                setMode(v[0] as Mode);
                track("fractions_mode", { mode: v[0] === "colour" ? "I will colour" : "Show me" });
                reset();
              }}
            >
              <ToggleGroupItem value="show">Show me</ToggleGroupItem>
              <ToggleGroupItem value="colour">I will colour</ToggleGroupItem>
            </ToggleGroup>
          </div>

          <Button variant="outline" onClick={surprise} className="self-start">
            <Shuffle />
            Surprise me
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col items-center gap-5 py-2">
          {mode === "colour" && (
            <p className="text-center text-lg font-medium">
              Tap the parts to colour <span className="text-amber-600 dark:text-amber-400">{fracName(num, den)}</span> ({num}/{den}) of the {name}.
            </p>
          )}

          <div className="flex w-full flex-wrap items-center justify-center gap-6 sm:gap-10">
            <FractionShape
              key={`${shape}-${den}`}
              shape={shape}
              parts={den}
              shaded={mode === "show" ? num : tapped}
              onToggle={mode === "colour" ? toggle : undefined}
              className="max-w-[260px] flex-1 basis-48"
            />
            {mode === "show" && (
              <div className="flex items-center gap-4">
                <FractionText numerator={num} denominator={den} className="text-6xl font-bold" />
                <div className="flex flex-col gap-6 text-sm text-muted-foreground">
                  <span>
                    ← <b className="text-foreground">numerator</b>: parts coloured
                  </span>
                  <span>
                    ← <b className="text-foreground">denominator</b>: equal parts in all
                  </span>
                </div>
              </div>
            )}
          </div>

          {mode === "show" ? (
            <div className="flex w-full max-w-xl flex-col gap-2 rounded-lg bg-muted/60 p-4 text-base">
              <p>
                The {name} is cut into <b>{plural(den, "equal part")}</b>. <b>{numberWord(num)[0].toUpperCase() + numberWord(num).slice(1)}</b> {num === 1 ? "part is" : "parts are"}{" "}
                coloured.
              </p>
              <p>
                {num} out of {den} equal parts = <b>{num}/{den}</b>, read as <b className="text-amber-600 dark:text-amber-400">{fracName(num, den)}</b>.
              </p>
              <p className="text-muted-foreground">
                Not coloured: {left}/{den} ({fracName(left, den)}). {fracName(num, den)[0].toUpperCase() + fracName(num, den).slice(1)} and {fracName(left, den)} together make a whole.
              </p>
            </div>
          ) : (
            <div className="flex w-full max-w-xl flex-col items-center gap-3">
              <p className="text-sm text-muted-foreground">
                Coloured: {colouredCount} of {den} parts
              </p>
              <div className="flex gap-2">
                <Button
                  onClick={() => {
                    setChecked(true);
                    track("fractions_check", { shape, fraction: `${num}/${den}`, correct: colouredCount === num });
                  }}
                  disabled={colouredCount === 0}
                >
                  Check
                </Button>
                <Button variant="outline" onClick={reset} disabled={colouredCount === 0}>
                  <Eraser />
                  Clear
                </Button>
              </div>
              {checked &&
                (colouredCount === num ? (
                  <Alert className="border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-400">
                    <CheckCircle2 />
                    <AlertTitle>Well done!</AlertTitle>
                    <AlertDescription className="text-green-700 dark:text-green-400">
                      You coloured {num} out of {den} equal parts. That is {num}/{den}, {fracName(num, den)}.
                    </AlertDescription>
                  </Alert>
                ) : (
                  <Alert variant="destructive">
                    <XCircle />
                    <AlertTitle>Not yet</AlertTitle>
                    <AlertDescription>
                      You coloured {colouredCount} of {den} parts. For {num}/{den} the numerator is {num}, so colour exactly {plural(num, "part")}.
                    </AlertDescription>
                  </Alert>
                ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
