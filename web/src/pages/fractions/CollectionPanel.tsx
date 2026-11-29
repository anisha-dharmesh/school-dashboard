import { useState } from "react";
import FractionCollection from "../../components/fractions/FractionCollection";
import FractionText from "../../components/fractions/FractionText";
import { CHAPTER_FRACTIONS, fracName, numberWord } from "../../fractions/fractions";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Label } from "../../components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "../../components/ui/toggle-group";

const THINGS = [
  { item: "🦆", name: "ducks" },
  { item: "🍭", name: "lollipops" },
  { item: "🔔", name: "bells" },
  { item: "🍬", name: "toffees" },
  { item: "🌸", name: "flowers" },
  { item: "🧁", name: "cupcakes" },
  { item: "🥚", name: "eggs" },
  { item: "⭐", name: "stars" },
];

/** Totals that split evenly into `d` groups: d, 2d, ... 6d. */
const totalsFor = (d: number) => Array.from({ length: 6 }, (_, i) => d * (i + 1));

export default function CollectionPanel() {
  const [thing, setThing] = useState(0);
  const [frac, setFrac] = useState(2); // index into CHAPTER_FRACTIONS: 2/3
  const [total, setTotal] = useState(12);

  const [num, den] = CHAPTER_FRACTIONS[frac];
  const { item, name } = THINGS[thing];
  const per = total / den;
  const answer = num * per;

  function changeFrac(i: number) {
    const d = CHAPTER_FRACTIONS[i][1];
    setFrac(i);
    // Keep the total if it still splits evenly, else the nearest one that does.
    if (total % d !== 0) setTotal(Math.max(d, Math.round(total / d) * d));
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Fraction of a collection</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label>1. Pick the things</Label>
            <ToggleGroup variant="outline" value={[String(thing)]} onValueChange={(v) => v[0] !== undefined && setThing(Number(v[0]))} className="flex-wrap">
              {THINGS.map((t, i) => (
                <ToggleGroupItem key={t.name} value={String(i)} aria-label={t.name} className="text-xl">
                  {t.item}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div className="flex flex-col gap-2">
            <Label>2. Pick the fraction</Label>
            <ToggleGroup variant="outline" value={[String(frac)]} onValueChange={(v) => v[0] !== undefined && changeFrac(Number(v[0]))} className="flex-wrap">
              {CHAPTER_FRACTIONS.map(([n, d], i) => (
                <ToggleGroupItem key={i} value={String(i)} aria-label={fracName(n, d)} className="h-14 min-w-12 text-lg">
                  <FractionText numerator={n} denominator={d} />
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div className="flex flex-col gap-2">
            <Label>3. How many {name}?</Label>
            <ToggleGroup variant="outline" value={[String(total)]} onValueChange={(v) => v[0] !== undefined && setTotal(Number(v[0]))} className="flex-wrap">
              {totalsFor(den).map((t) => (
                <ToggleGroupItem key={t} value={String(t)} className="min-w-11 tabular-nums">
                  {t}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <p className="text-xs text-muted-foreground">Only numbers that make {den} equal groups.</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col items-center gap-5 py-2">
          <p className="flex items-center gap-2 text-center text-xl font-medium">
            <FractionText numerator={num} denominator={den} className="text-2xl" /> of {total} {name} = <span className="text-3xl font-bold text-amber-600 dark:text-amber-400">{answer}</span>
          </p>

          <FractionCollection item={item} total={total} coloured={answer} groups={den} className="justify-center" />

          <div className="flex w-full max-w-xl flex-col gap-2 rounded-lg bg-muted/60 p-4 text-base">
            <p>
              <b>Step 1.</b> The denominator is {den}, so make {numberWord(den)} equal groups: {total} ÷ {den} = <b>{per}</b> {name} in each group.
            </p>
            <p>
              <b>Step 2.</b> The numerator is {num}, so take {num === 1 ? "one group" : `${numberWord(num)} groups`}: {num} × {per} = <b>{answer}</b> {name}.
            </p>
            <p className="text-muted-foreground">
              Textbook way:{" "}
              {num === 1 ? (
                <>
                  {fracName(num, den)} of {total} = {total} ÷ {den} = {answer}
                </>
              ) : (
                <>
                  {fracName(num, den)} of {total} = ({num} × {total}) ÷ {den} = {num * total} ÷ {den} = {answer}
                </>
              )}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
