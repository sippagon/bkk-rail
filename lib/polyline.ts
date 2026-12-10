export type Pt = [number, number];

/** Distance along `line` of the point on it nearest to `p` (planar). */
export function projectAlong(line: Pt[], p: Pt): number {
  let best = Infinity;
  let bestAlong = 0;
  let along = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = line[i]!;
    const [bx, by] = line[i + 1]!;
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (len * len)));
    const d = Math.hypot(p[0] - (ax + t * dx), p[1] - (ay + t * dy));
    if (d < best) {
      best = d;
      bestAlong = along + t * len;
    }
    along += len;
  }
  return bestAlong;
}

/** The part of `line` between distances a and b along it (order kept from a to b). */
export function slice(line: Pt[], a: number, b: number): Pt[] {
  const [lo, hi] = a <= b ? [a, b] : [b, a];
  const out: Pt[] = [];
  let along = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const p = line[i]!;
    const q = line[i + 1]!;
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const at = (d: number): Pt => {
      const t = len === 0 ? 0 : (d - along) / len;
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    };
    if (along + len >= lo && along <= hi) {
      if (!out.length) out.push(at(Math.max(lo, along)));
      out.push(at(Math.min(hi, along + len)));
    }
    along += len;
  }
  return a <= b ? out : out.reverse();
}

/** Sub-path of `line` between the points nearest to `from` and `to`. */
export function between(line: Pt[], from: Pt, to: Pt): Pt[] {
  return slice(line, projectAlong(line, from), projectAlong(line, to));
}

/** One polyline or several → always several. */
export const asParts = (x: Pt[] | Pt[][]): Pt[][] => (Array.isArray(x[0]?.[0]) ? (x as Pt[][]) : [x as Pt[]]);

const len = (p: Pt[]) => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i]![0], q[1] - p[i]![1]), 0);

/**
 * Path along the track through consecutive stops. Each stop-to-stop piece is cut from the part of the
 * line that runs closest to both stops; if that piece is far longer than the straight hop (loops,
 * lines that pass the same place twice), the straight hop is used instead.
 */
export function pathThrough(parts: Pt[][], stops: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i]!;
    const b = stops[i + 1]!;
    const direct = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let best: Pt[] = [a, b];
    let bestLen = Infinity;
    for (const part of parts) {
      const piece = between(part, a, b);
      const l = len(piece);
      if (piece.length >= 2 && l < bestLen && l <= direct * 3 + 1e-9) {
        best = piece;
        bestLen = l;
      }
    }
    out.push(...(out.length ? best.slice(1) : best));
  }
  return out;
}
