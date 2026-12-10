export type LngLat = [number, number];

const R = 6371008.8; // mean Earth radius, metres

export function haversineMeters([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLng = (lng2 - lng1) * toRad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Shortest distance from a point to a polyline, metres (local flat projection; fine at city scale). */
export function distanceToPolylineMeters(p: LngLat, line: LngLat[]): number {
  const k = Math.cos((p[1] * Math.PI) / 180);
  const xy = ([lng, lat]: LngLat) => [((lng * Math.PI) / 180) * R * k, ((lat * Math.PI) / 180) * R] as const;
  const [px, py] = xy(p);
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = xy(line[i]!);
    const [bx, by] = xy(line[i + 1]!);
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
    best = Math.min(best, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
  }
  return best;
}
