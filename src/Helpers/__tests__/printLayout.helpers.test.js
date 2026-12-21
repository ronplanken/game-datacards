import { describe, expect, it } from "vitest";
import { buildPageRule, cardsFitPage, findFittingScale, getPageSize, measureCard } from "../printLayout.helpers";

const A4 = { width: 794, height: 1122 };
const unit = { width: 1077, height: 714, scalesLayout: true };
const repeat = (card, count) => Array.from({ length: count }, () => card);

describe("getPageSize", () => {
  it("returns the size of a known page", () => {
    expect(getPageSize("A5", null, "portrait")).toEqual({ width: "148mm", height: "210mm" });
  });

  it("swaps the sides in landscape", () => {
    expect(getPageSize("Letter (US)", null, "landscape")).toEqual({ width: "11in", height: "8.5in" });
  });

  it("uses the custom size and falls back to A4 for an unknown page", () => {
    expect(getPageSize("custom", { width: "10cm", height: "20cm" }, "portrait")).toEqual({
      width: "10cm",
      height: "20cm",
    });
    expect(getPageSize("unknown", null, "portrait")).toEqual({ width: "210mm", height: "297mm" });
  });
});

describe("buildPageRule", () => {
  it("writes the page size with the width first", () => {
    expect(buildPageRule({ width: "210mm", height: "297mm" })).toBe("@page { size: 210mm 297mm; margin: 0; }");
  });

  it.each(["", "15", "0mm", "abc", "10cm; } body { display: none", undefined])(
    "ignores the invalid length %s",
    (width) => {
      expect(buildPageRule({ width, height: "297mm" })).toBe("");
    },
  );
});

describe("cardsFitPage", () => {
  it("rejects a full size unit card on portrait A4", () => {
    expect(cardsFitPage({ ...A4, cards: [unit], scale: 100 })).toBe(false);
    expect(cardsFitPage({ ...A4, cards: [unit], scale: 73 })).toBe(true);
  });

  it("detects cards that wrap past the bottom of the page", () => {
    expect(cardsFitPage({ ...A4, cards: repeat(unit, 2), scale: 66 })).toBe(true);
    expect(cardsFitPage({ ...A4, cards: repeat(unit, 6), scale: 66 })).toBe(false);
  });

  it("counts the gap between rows", () => {
    const cards = repeat({ width: 700, height: 555, scalesLayout: true }, 2);
    expect(cardsFitPage({ ...A4, cards, scale: 100, rowGap: 10 })).toBe(true);
    expect(cardsFitPage({ ...A4, cards, scale: 100, rowGap: 20 })).toBe(false);
  });

  it("keeps the unscaled layout size for cards that scale with a transform", () => {
    const cards = repeat({ width: 460, height: 620, scalesLayout: false }, 2);
    expect(cardsFitPage({ ...A4, cards, scale: 80 })).toBe(true);
    expect(cardsFitPage({ ...A4, cards, scale: 100 })).toBe(false);
  });
});

describe("findFittingScale", () => {
  it("returns the largest scale that fits every page", () => {
    expect(findFittingScale([{ ...A4, cards: [unit] }], {})).toBe(73);
    expect(
      findFittingScale(
        [
          { ...A4, cards: [unit] },
          { ...A4, cards: repeat(unit, 6) },
        ],
        {},
      ),
    ).toBe(36);
  });

  it("does not enlarge small cards", () => {
    expect(findFittingScale([{ ...A4, cards: [{ width: 260, height: 458, scalesLayout: true }] }], {})).toBe(100);
  });

  it("returns null when no scale fits", () => {
    expect(findFittingScale([{ width: 100, height: 100, cards: [unit] }], {})).toBeNull();
  });
});

describe("measureCard", () => {
  it("derives the full size from an inline size that already has the scale applied", () => {
    const element = document.createElement("div");
    element.style.width = "538.5px";
    element.style.height = "357px";
    expect(measureCard(element, 50)).toEqual({ width: 1077, height: 714, scalesLayout: true });
  });

  it("reads the size of the inner card otherwise", () => {
    const element = document.createElement("div");
    const inner = document.createElement("div");
    Object.defineProperties(inner, { offsetWidth: { value: 460 }, offsetHeight: { value: 620 } });
    element.appendChild(inner);
    expect(measureCard(element, 50)).toEqual({ width: 460, height: 620, scalesLayout: false });
  });
});
