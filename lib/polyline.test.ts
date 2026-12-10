import { describe, expect, it } from "vitest";
import { between, projectAlong, type Pt } from "./polyline";

const L: Pt[] = [[0, 0], [10, 0], [10, 10]];

describe("polyline", () => {
  it("projects onto the nearest segment", () => {
    expect(projectAlong(L, [5, 1])).toBe(5);
    expect(projectAlong(L, [11, 5])).toBe(15);
  });

  it("slices across a bend and keeps direction", () => {
    expect(between(L, [5, 0], [10, 5])).toEqual([[5, 0], [10, 0], [10, 5]]);
    expect(between(L, [10, 5], [5, 0])).toEqual([[10, 5], [10, 0], [5, 0]]);
  });
});
