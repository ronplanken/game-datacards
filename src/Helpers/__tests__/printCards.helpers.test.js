import { describe, expect, it } from "vitest";
import {
  buildPageRule,
  describePrintedSize,
  drawCornerMarks,
  drawFoldLines,
  drawOutlines,
  findSmallestText,
  getCategoryCards,
  getPrintSides,
  getSizeKey,
  getSizeOptions,
  hasPrintableBack,
  parseSizeKey,
  slotTransform,
} from "../printCards.helpers";
import { CARD_SIZES, fitSize, fixedSize, planPrintJob, scaleSize } from "../printSheets.helpers";

const LANDSCAPE = { width: 1077, height: 714 };
const PORTRAIT = { width: 260, height: 458 };
const item = (group, native, hasBack = false, id = group) => ({ id, group, native, hasBack });

describe("getCategoryCards", () => {
  const categories = [
    { uuid: "a", cards: [{ name: "One" }] },
    { uuid: "b", parentId: "a", cards: [{ name: "Two" }] },
    { uuid: "c", type: "list", cards: [{ name: "Three" }] },
  ];

  it("adds the cards of sub-categories, except for lists", () => {
    expect(getCategoryCards(categories[0], categories).map(({ name }) => name)).toEqual(["One", "Two"]);
    expect(getCategoryCards(categories[2], [...categories, { parentId: "c", cards: [{}] }])).toHaveLength(1);
    expect(getCategoryCards(undefined)).toEqual([]);
  });
});

describe("hasPrintableBack", () => {
  const unit = { source: "40k-10e", cardType: "DataCard", variant: "double" };

  it.each([
    [unit, false, true],
    [{ ...unit, source: "40k-11e" }, false, true],
    [unit, true, false],
    [{ ...unit, variant: "full" }, false, false],
    [{ ...unit, variant: "basic" }, false, false],
    [{ ...unit, templateId: "t" }, false, false],
    [{ ...unit, cardType: "stratagem" }, false, false],
    [{ ...unit, source: "aos" }, false, false],
  ])("%o with combined cards %s gives %s", (card, combined, expected) => {
    expect(hasPrintableBack(card, combined)).toBe(expected);
  });
});

describe("findSmallestText", () => {
  it("only looks at elements with their own text", () => {
    const element = document.createElement("div");
    element.innerHTML = `<p style="font-size: 4px"><b style="font-size: 12px">A</b></p><i style="font-size: 9px">B</i>`;
    expect(findSmallestText(element)).toBe(9);
    expect(findSmallestText(document.createElement("div"))).toBeNull();
  });
});

describe("describePrintedSize", () => {
  it("gives the width in millimetres and the text in points", () => {
    const plan = planPrintJob([{ ...item("unit", LANDSCAPE), smallestText: 11.2 }]);
    const printed = describePrintedSize(plan.sheets, "unit");
    expect(printed.width).toBe(190);
    expect(printed.textPoints).toBeCloseTo(5.6, 1);
    expect(describePrintedSize(plan.sheets, "rule")).toBeNull();
  });
});

describe("getPrintSides", () => {
  const sizes = { unit: fitSize(1), stratagem: fitSize(1) };
  const sides = (items) =>
    getPrintSides(planPrintJob(items, { sides: "duplex", sizes })).map(({ sheet, side, slots }) => [
      sheet,
      side,
      slots.length,
    ]);

  it("keeps an empty back between sheets so that later fronts stay in front", () => {
    expect(sides([item("stratagem", PORTRAIT), item("unit", LANDSCAPE, true)])).toEqual([
      [0, "front", 1],
      [0, "back", 0],
      [1, "front", 1],
      [1, "back", 1],
    ]);
  });

  it("leaves out empty backs at the end or when no card has a back", () => {
    expect(sides([item("unit", LANDSCAPE, true), item("stratagem", PORTRAIT)])).toHaveLength(3);
    expect(sides([item("stratagem", PORTRAIT)])).toHaveLength(1);
  });
});

describe("drawing", () => {
  it("draws marks, outlines and fold lines in millimetres", () => {
    const box = { x: 10, y: 20, width: 63, height: 88 };
    expect(drawOutlines([box])).toBe("M10 20h63v88h-63z");
    expect(drawCornerMarks([box]).match(/M/g)).toHaveLength(8);
    expect(drawCornerMarks([box]).startsWith("M9.2 20h-3M10 19.2v-3")).toBe(true);
    expect(drawFoldLines([{ x1: 1, y1: 2, x2: 3, y2: 2 }])).toBe("M1 2L3 2");
  });

  it("builds the page rule and the card transform", () => {
    expect(buildPageRule({ width: 297, height: 210 })).toBe("@page { size: 297mm 210mm; margin: 0; }");
    expect(slotTransform({ rotation: 90, scale: 25.4 / 96 })).toBe("translate(-50%, -50%) rotate(90deg) scale(1)");
  });
});

describe("size options", () => {
  it("writes sizes in the direction of the card", () => {
    expect(getSizeOptions(LANDSCAPE)[4].label).toBe("Standard sleeve, 88 x 63 mm");
    expect(getSizeOptions(PORTRAIT)[4].label).toBe("Standard sleeve, 63 x 88 mm");
  });

  it("converts between sizes and options", () => {
    getSizeOptions(LANDSCAPE).forEach(({ value }) =>
      expect(getSizeKey(parseSizeKey(value, fitSize(1), LANDSCAPE))).toBe(value),
    );
    expect(getSizeKey(fitSize(5))).toBe("perSheet");
  });

  it("starts a scale close to the current size", () => {
    expect(parseSizeKey("scale", fixedSize(CARD_SIZES.official), LANDSCAPE)).toEqual(scaleSize(66));
  });

  it("starts a custom size from the current size and stays custom", () => {
    const custom = parseSizeKey("custom", fixedSize(CARD_SIZES.standard), LANDSCAPE);
    expect(custom).toMatchObject({ width: 88, height: 63 });
    expect(getSizeKey(custom)).toBe("custom");
  });
});
