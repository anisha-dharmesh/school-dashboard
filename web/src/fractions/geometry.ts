// Shapes split into equal parts, as SVG paths in a 200 x 200 box.
//
// Most shapes are cut by straight lines from their centre ("sectors"). A
// sector cut only gives truly equal parts when turning the shape by one part's
// angle lands it back on itself (or the cut lines are lines of symmetry), so
// every shape below picks a start angle and a part count that guarantee that:
// a circle splits any way, a square into 2 or 4, a hexagon into 2, 3 or 4,
// a triangle into 2 or 3 (and into 4 by joining the midpoints of its sides).
//
// Rather than computing the polygon for each piece, a part is drawn as the
// whole shape clipped to a region (a wedge or a strip) -- see FractionShape.

export type ShapeId = "circle" | "square" | "bar" | "triangle" | "hexagon" | "star" | "flower" | "grid" | "squareX";

/** The shapes the simulator offers, in the order shown. "grid" and "squareX" are only used by textbook pictures. */
export const SIM_SHAPES: { id: ShapeId; label: string }[] = [
  { id: "circle", label: "Circle" },
  { id: "square", label: "Square" },
  { id: "bar", label: "Chocolate bar" },
  { id: "triangle", label: "Triangle" },
  { id: "hexagon", label: "Hexagon" },
  { id: "star", label: "Star" },
  { id: "flower", label: "Flower" },
];

export const shapeName = (id: ShapeId): string =>
  ({ circle: "circle", square: "square", bar: "chocolate bar", triangle: "triangle", hexagon: "hexagon", star: "star", flower: "flower", grid: "square", squareX: "square" })[id];

export interface Part {
  /** What to fill. */
  d: string;
  /** Optional region `d` is clipped to. */
  clip?: string;
}

export interface Layout {
  /** The whole shape: stroked as the border, and the clip for the cut lines. */
  outline: string;
  parts: Part[];
  /** The cut lines between parts (drawn clipped to the outline). */
  cuts: string;
  /** Drawn on top, not a part (the flower's middle). */
  decoration?: string;
}

type Pt = [number, number];
const C: Pt = [100, 100];
const rad = (deg: number) => (deg * Math.PI) / 180;
const polar = ([cx, cy]: Pt, r: number, deg: number): Pt => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))];
const f = (n: number) => Math.round(n * 100) / 100;
const poly = (pts: Pt[]) => `M ${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(" L ")} Z`;
const line = (a: Pt, b: Pt) => `M ${f(a[0])} ${f(a[1])} L ${f(b[0])} ${f(b[1])}`;
const regular = (center: Pt, r: number, sides: number, start: number): Pt[] =>
  Array.from({ length: sides }, (_, i) => polar(center, r, start + (360 * i) / sides));

/** A pie-slice region from `center`, big enough to cover any shape here. */
function wedge(center: Pt, a0: number, a1: number): string {
  const steps = Math.max(2, Math.ceil((a1 - a0) / 30));
  const pts: Pt[] = [center];
  for (let i = 0; i <= steps; i++) pts.push(polar(center, 400, a0 + ((a1 - a0) * i) / steps));
  return poly(pts);
}

function sectors(outline: string, center: Pt, n: number, start: number): Layout {
  const step = 360 / n;
  const parts = Array.from({ length: n }, (_, i) => ({ d: outline, clip: wedge(center, start + i * step, start + (i + 1) * step) }));
  const cuts = n < 2 ? "" : Array.from({ length: n }, (_, i) => line(center, polar(center, 400, start + i * step))).join(" ");
  return { outline, parts, cuts };
}

/** `cols` x `rows` equal cells of a rectangle, numbered row by row. */
function cells(x: number, y: number, w: number, h: number, cols: number, rows: number): Layout {
  const outline = poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
  const cw = w / cols;
  const ch = h / rows;
  const parts: Part[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) parts.push({ d: poly([[x + c * cw, y + r * ch], [x + (c + 1) * cw, y + r * ch], [x + (c + 1) * cw, y + (r + 1) * ch], [x + c * cw, y + (r + 1) * ch]]) });
  const cuts = [
    ...Array.from({ length: cols - 1 }, (_, i) => line([x + (i + 1) * cw, y], [x + (i + 1) * cw, y + h])),
    ...Array.from({ length: rows - 1 }, (_, i) => line([x, y + (i + 1) * ch], [x + w, y + (i + 1) * ch])),
  ].join(" ");
  return { outline, parts, cuts };
}

/** Rows and columns for a grid of n cells, as square-ish as possible. */
function gridShape(n: number): [cols: number, rows: number] {
  for (let rows = Math.floor(Math.sqrt(n)); rows > 1; rows--) if (n % rows === 0) return [n / rows, rows];
  return [n, 1];
}

const CIRCLE = "M 10 100 A 90 90 0 1 0 190 100 A 90 90 0 1 0 10 100 Z";
const TRI_CENTER: Pt = [100, 115];

function triangle(n: number): Layout {
  const [a, b, c] = regular(TRI_CENTER, 100, 3, -90); // top, bottom-right, bottom-left
  const outline = poly([a, b, c]);
  if (n !== 4) return sectors(outline, TRI_CENTER, n, -90);
  const mid = (p: Pt, q: Pt): Pt => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const ab = mid(a, b);
  const bc = mid(b, c);
  const ca = mid(c, a);
  return {
    outline,
    parts: [{ d: poly([a, ab, ca]) }, { d: poly([ab, b, bc]) }, { d: poly([ca, bc, c]) }, { d: poly([ab, bc, ca]) }],
    cuts: poly([ab, bc, ca]),
  };
}

function star(n: number): Layout {
  // A 4-pointed star halves and quarters evenly; thirds need 6 points.
  const points = n === 3 ? 6 : 4;
  const inner = points === 4 ? 30 : 42;
  const pts: Pt[] = [];
  for (let i = 0; i < points * 2; i++) pts.push(polar(C, i % 2 === 0 ? 95 : inner, -90 + (180 * i) / points));
  // Cut through the dips between points, so each part keeps whole points.
  return sectors(poly(pts), C, n, -90 + 180 / points);
}

function flower(n: number): Layout {
  const width = n === 2 ? 48 : n === 3 ? 40 : 34;
  const petals = Array.from({ length: n }, (_, i) => {
    const deg = -90 + (360 * i) / n;
    const tip = polar(C, 92, deg);
    const l = polar(C, 70, deg - width);
    const r = polar(C, 70, deg + width);
    const lt = polar(tip, 22, deg - 90);
    const rt = polar(tip, 22, deg + 90);
    return `M 100 100 C ${f(l[0])} ${f(l[1])} ${f(lt[0])} ${f(lt[1])} ${f(tip[0])} ${f(tip[1])} C ${f(rt[0])} ${f(rt[1])} ${f(r[0])} ${f(r[1])} 100 100 Z`;
  });
  return { outline: petals.join(" "), parts: petals.map((d) => ({ d })), cuts: "", decoration: "M 88 100 A 12 12 0 1 0 112 100 A 12 12 0 1 0 88 100 Z" };
}

/** The shape split into `n` equal parts. Parts are in shading order (clockwise from the top, or left to right). */
export function layout(shape: ShapeId, n: number): Layout {
  switch (shape) {
    case "circle":
      return sectors(CIRCLE, C, n, -90);
    case "square":
      // Halves and quarters by cutting through the middle; thirds as strips.
      return n === 2 || n === 4 ? sectors(poly([[20, 20], [180, 20], [180, 180], [20, 180]]), C, n, -90) : cells(20, 20, 160, 160, n, 1);
    case "squareX":
      return sectors(poly([[20, 20], [180, 20], [180, 180], [20, 180]]), C, n, -135);
    case "bar":
      return cells(10, 55, 180, 90, n, 1);
    case "grid": {
      const [cols, rows] = gridShape(n);
      return cols > rows * 2 ? cells(10, 55, 180, 90, cols, rows) : cells(20, 20, 160, 160, cols, rows);
    }
    case "triangle":
      return triangle(n);
    case "hexagon":
      // Pointy-top: 2 and 3 parts by turning, 4 by its two lines of symmetry.
      return sectors(poly(regular(C, 92, 6, -90)), C, n, -90);
    case "star":
      return star(n);
    case "flower":
      return flower(n);
  }
}
