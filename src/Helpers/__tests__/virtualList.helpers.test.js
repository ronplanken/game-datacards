import { describe, expect, it } from "vitest";
import { getVisibleRange } from "../virtualList.helpers";

describe("getVisibleRange", () => {
  it.each([
    [
      { offset: 0, length: 500, total: 80 },
      { start: 0, end: 14 },
    ],
    [
      { offset: 2000, length: 500, total: 80 },
      { start: 36, end: 54 },
    ],
    [
      { offset: 3500, length: 500, total: 80 },
      { start: 66, end: 80 },
    ],
    [
      { offset: 0, length: 500, total: 3 },
      { start: 0, end: 3 },
    ],
    [
      { offset: 3500, length: 500, total: 2 },
      { start: 0, end: 2 },
    ],
  ])("gives the items in view with some extra for %o", (view, expected) => {
    expect(getVisibleRange({ ...view, step: 50 })).toEqual(expected);
  });
});
