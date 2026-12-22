import { describe, expect, it } from "vitest";
import {
  CARD_SIZES,
  DEFAULT_PRINT_JOB,
  PAPER_SIZES,
  PRINT_PRESETS,
  fitSize,
  fixedSize,
  getPrintGroup,
  migratePrintSettings,
  parseLength,
  planPrintJob,
  scaleSize,
} from "../printSheets.helpers";

const NATIVE = {
  unit: { width: 1077, height: 714 },
  stratagem: { width: 260, height: 458 },
};
const make = (group, count, hasBack = group === "unit") =>
  Array.from({ length: count }, (_, index) => ({ id: `${group}-${index}`, group, native: NATIVE[group], hasBack }));
const ids = (slots) => slots.map((slot) => slot.item.id);
const army = [...make("unit", 6), ...make("stratagem", 3)];

const overlaps = (a, b) =>
  a.x + a.width > b.x + 0.01 &&
  b.x + b.width > a.x + 0.01 &&
  a.y + a.height > b.y + 0.01 &&
  b.y + b.height > a.y + 0.01;

const papers = Object.keys(PAPER_SIZES);
const presets = Object.keys(PRINT_PRESETS);
const sides = ["front", "back", "duplex", "fold"];
const combinations = papers.flatMap((paper) => presets.flatMap((preset) => sides.map((side) => [paper, preset, side])));

describe("planPrintJob for every paper, preset and side", () => {
  it.each(combinations)("%s, %s, %s keeps every card inside the margins", (paper, preset, side) => {
    const plan = planPrintJob(army, { paper, sides: side, sizes: PRINT_PRESETS[preset].sizes });
    const fronts = plan.sheets.flatMap((sheet) =>
      sheet.front.filter((slot) => side === "back" || slot.side === "front"),
    );

    expect(new Set([...ids(fronts), ...plan.unplaced.map((item) => item.id)]).size).toBe(army.length);
    expect(fronts.length + plan.unplaced.length).toBe(army.length);

    plan.sheets.forEach((sheet) => {
      [sheet.front, sheet.back].forEach((slots) =>
        slots.forEach((slot, index) => {
          expect(slot.x).toBeGreaterThanOrEqual(5 - 0.02);
          expect(slot.y).toBeGreaterThanOrEqual(5 - 0.02);
          expect(slot.x + slot.width).toBeLessThanOrEqual(plan.width - 5 + 0.02);
          expect(slot.y + slot.height).toBeLessThanOrEqual(plan.height - 5 + 0.02);
          expect(slots.slice(index + 1).some((other) => overlaps(slot, other))).toBe(false);
        }),
      );
    });
  });
});

describe("planPrintJob", () => {
  it.each([
    ["A4", CARD_SIZES.official, 2],
    ["letter", CARD_SIZES.official, 2],
    ["A3", CARD_SIZES.official, 4],
    ["A4", CARD_SIZES.tarot, 4],
    ["A4", CARD_SIZES.standard, 9],
    ["letter", CARD_SIZES.standard, 8],
  ])("fits the expected number of units on %s", (paper, size, expected) => {
    const plan = planPrintJob(make("unit", 30), { paper, sizes: { unit: fixedSize(size) } });
    expect(plan.sheets[0].front).toHaveLength(expected);
  });

  it("puts cards with the same cut size on one sheet", () => {
    const plan = planPrintJob(army, { sizes: PRINT_PRESETS.sleeves.sizes });
    expect(plan.sheets).toHaveLength(1);
    expect(plan.sheets[0].front).toHaveLength(9);
  });

  it("starts a new sheet for another cut size", () => {
    const plan = planPrintJob(army, { sizes: PRINT_PRESETS.official.sizes });
    expect(plan.sheets.map((sheet) => sheet.front.length)).toEqual([2, 2, 2, 3]);
  });

  it("scales the card to its size in millimetres", () => {
    const [slot] = planPrintJob(make("unit", 1), { sizes: PRINT_PRESETS.official.sizes }).sheets[0].front;
    expect(slot.cardWidth).toBe(190);
    expect(slot.scale * NATIVE.unit.width).toBeCloseTo(190, 0);
  });

  it("scales the card to a percentage of its size on screen", () => {
    const [slot] = planPrintJob(make("unit", 1), { sizes: { unit: scaleSize(50) } }).sheets[0].front;
    expect(slot.cardWidth).toBeCloseTo((1077 * 25.4) / 96 / 2);
    expect(slot.scale * (96 / 25.4)).toBeCloseTo(0.5);
  });

  it.each([
    ["left", "top", 10, 10],
    ["center", "center", 41.5, 115.5],
    ["right", "bottom", 73, 221],
  ])("aligns the cards %s and %s within the margins", (alignX, alignY, x, y) => {
    const settings = { margin: 10, orientation: "portrait", rowGap: 0, columnGap: 0, alignX, alignY };
    const size = fixedSize({ width: 127, height: 66 });
    const [slot] = planPrintJob(make("unit", 1), { ...settings, sizes: { unit: size } }).sheets[0].front;
    expect(slot.x).toBeCloseTo(x);
    expect(slot.y).toBeCloseTo(y);
  });

  it("keeps rows and columns apart by their own space", () => {
    const settings = { orientation: "portrait", rowGap: 10, columnGap: 2, alignX: "left", alignY: "top" };
    const plan = planPrintJob(make("unit", 9), { ...settings, sizes: PRINT_PRESETS.sleeves.sizes });
    const xs = [...new Set(plan.sheets[0].front.map((slot) => slot.x))];
    const ys = [...new Set(plan.sheets[0].front.map((slot) => slot.y))];
    const { width, height } = plan.sheets[0].front[0];
    expect(xs[1] - xs[0]).toBeCloseTo(width + 2);
    expect(ys[1] - ys[0]).toBeCloseTo(height + 10);
  });

  it("honours a fixed orientation", () => {
    const plan = planPrintJob(army, { orientation: "landscape", sizes: PRINT_PRESETS.sleeves.sizes });
    expect([plan.orientation, plan.width, plan.height]).toEqual(["landscape", 297, 210]);
  });

  it("puts cards with different heights on one sheet", () => {
    const tall = { ...make("unit", 1)[0], id: "tall", native: { width: 1077, height: 900 } };
    const plan = planPrintJob([...make("unit", 3), tall], { sizes: { unit: fitSize(4) } });
    expect(plan.sheets).toHaveLength(1);
    expect(new Set(plan.sheets[0].front.map((slot) => slot.width)).size).toBe(1);
  });

  it("uses the default size for a group without a size", () => {
    const [slot] = planPrintJob(make("stratagem", 1), { sizes: { unit: fitSize(1) } }).sheets[0].front;
    expect(slot.cardWidth).toBe(CARD_SIZES.tarot.width);
  });

  it("uses at most the requested number per sheet", () => {
    const plan = planPrintJob(make("unit", 7), { sizes: { unit: fitSize(5) } });
    expect(plan.sheets.map((sheet) => sheet.front.length)).toEqual([5, 2]);
  });

  it("reports cards that do not fit and still places the rest", () => {
    const plan = planPrintJob(army, {
      paper: "A5",
      sizes: { unit: fixedSize({ width: 300, height: 200 }), stratagem: fixedSize(CARD_SIZES.standard) },
    });
    expect(plan.unplaced).toHaveLength(6);
    expect(plan.sheets.flatMap((sheet) => sheet.front)).toHaveLength(3);
  });

  it("returns no sheets without cards or when the margin fills the page", () => {
    expect(planPrintJob([]).sheets).toEqual([]);
    expect(planPrintJob(army, { margin: 200 }).unplaced).toHaveLength(9);
  });
});

describe("two-sided printing", () => {
  it("places every back behind its own front", () => {
    const cases = ["portrait", "landscape"].flatMap((orientation) =>
      ["left", "center", "right"].map((alignX) => ({ orientation, alignX })),
    );
    cases.forEach((settings) => {
      const plan = planPrintJob(army, { ...settings, sides: "duplex", sizes: PRINT_PRESETS.sleeves.sizes });
      plan.sheets.forEach((sheet) =>
        sheet.back.forEach((back) => {
          const front = sheet.front.find((slot) => slot.item === back.item);
          expect(plan.width - back.x - back.width).toBeCloseTo(front.x);
          expect(back.y).toBeCloseTo(front.y);
          expect((front.rotation + back.rotation) % 360).toBe(0);
        }),
      );
    });
  });

  it("moves only the backs by the offset of the page orientation", () => {
    const base = { sides: "duplex", orientation: "portrait" };
    const plain = planPrintJob(army, base);
    const moved = planPrintJob(army, { ...base, backOffsets: { portrait: { x: 1.5, y: -2 } } });
    const other = planPrintJob(army, { ...base, backOffsets: { landscape: { x: 1.5, y: -2 } } });
    const slot = plain.sheets[0].back[0];
    expect(moved.sheets[0].back[0].x).toBeCloseTo(slot.x + 1.5);
    expect(moved.sheets[0].back[0].y).toBeCloseTo(slot.y - 2);
    expect(moved.sheets[0].front).toEqual(plain.sheets[0].front);
    expect(other).toEqual(plain);
  });

  it("names the edge to flip on", () => {
    expect(planPrintJob(army, { sides: "duplex", orientation: "portrait" }).flipEdge).toBe("long");
    expect(planPrintJob(army, { sides: "duplex", orientation: "landscape" }).flipEdge).toBe("short");
    expect(planPrintJob(army, { sides: "front" }).flipEdge).toBeNull();
  });

  it("leaves out backs for cards that have none", () => {
    const plan = planPrintJob(make("stratagem", 2), { sides: "duplex" });
    expect(plan.sheets[0].back).toEqual([]);
  });
});

describe("fold over", () => {
  it("puts the back upside down against the front with a fold line between them", () => {
    const [sheet] = planPrintJob(make("unit", 1), {
      sides: "fold",
      orientation: "portrait",
      sizes: PRINT_PRESETS.official.sizes,
    }).sheets;
    const [front, back] = sheet.front;
    expect([front.side, front.rotation, back.side, back.rotation]).toEqual(["front", 0, "back", 180]);
    expect(back.y).toBeCloseTo(front.y + front.height);
    expect(sheet.foldLines).toEqual([{ x1: front.x, y1: back.y, x2: front.x + front.width, y2: back.y }]);
    expect(sheet.cutBoxes[0].height).toBeCloseTo(252);
  });

  it("does not fold cards without a back", () => {
    const [sheet] = planPrintJob(make("stratagem", 1), { sides: "fold" }).sheets;
    expect(sheet.front).toHaveLength(1);
    expect(sheet.foldLines).toEqual([]);
  });
});

describe("getPrintGroup", () => {
  it.each([
    ["DataCard", "unit"],
    ["warscroll", "unit"],
    ["stratagem", "stratagem"],
    ["spell", "enhancement"],
    ["rule", "rule"],
    [undefined, "unit"],
  ])("maps %s to %s", (cardType, group) => {
    expect(getPrintGroup({ cardType })).toBe(group);
  });
});

describe("migratePrintSettings", () => {
  it("returns the defaults when nothing was saved", () => {
    expect(migratePrintSettings(undefined)).toEqual(DEFAULT_PRINT_JOB);
    expect(migratePrintSettings({})).toEqual(DEFAULT_PRINT_JOB);
  });

  it("returns the defaults when only the default settings were saved", () => {
    const untouched = {
      pageSize: "A4",
      pageOrientation: "portrait",
      cardAlignment: "space-evenly",
      customSize: { height: "15cm", width: "15cm" },
      verticalAlignment: "flex-start",
    };
    expect(migratePrintSettings(untouched)).toEqual(DEFAULT_PRINT_JOB);
  });

  it("keeps the saved scale", () => {
    const job = migratePrintSettings({ pageSize: "Letter (US)", pageOrientation: "landscape", cardScaling: 50 });
    expect(job.paper).toBe("letter");
    expect(job.orientation).toBe("landscape");
    expect(job.sizes.unit).toEqual(scaleSize(50));
    expect(job.sizes.stratagem).toEqual(scaleSize(50));
  });

  it("keeps the number per page when no scale was saved", () => {
    expect(migratePrintSettings({ pageSize: "A4", cardsPerPage: 4 }).sizes.unit).toEqual({ type: "fit", perSheet: 4 });
  });

  it("keeps an alignment that was changed", () => {
    const job = migratePrintSettings({ cardAlignment: "flex-start", verticalAlignment: "flex-end" });
    expect(job).toMatchObject({ alignX: "left", alignY: "bottom" });
  });

  it("converts gaps, sides and backgrounds", () => {
    const job = migratePrintSettings({
      pagePadding: 20,
      rowGap: 10,
      print_side: "frontAndBack",
      backgrounds: "greyprint",
    });
    expect(job).toMatchObject({ margin: 5.3, rowGap: 2.6, columnGap: 0, sides: "duplex", backgrounds: "greyprint" });
  });

  it("keeps the shape of a wide custom page", () => {
    const customSize = { width: "20cm", height: "4in" };
    const portrait = migratePrintSettings({ pageSize: "custom", customSize, pageOrientation: "portrait" });
    const landscape = migratePrintSettings({ pageSize: "custom", customSize, pageOrientation: "landscape" });
    expect(portrait.paper).toEqual({ width: 200, height: 101.6 });
    expect(portrait.orientation).toBe("landscape");
    expect(landscape.orientation).toBe("portrait");
  });

  it("falls back to A4 for an unreadable custom page", () => {
    expect(migratePrintSettings({ pageSize: "custom", customSize: { width: "abc", height: "" } }).paper).toBe("A4");
  });
});

describe("parseLength", () => {
  it.each([
    ["15cm", 150],
    ["1in", 25.4],
    ["96px", 25.4],
    ["15", null],
    ["0mm", null],
    [undefined, null],
  ])("reads %s as %s", (value, expected) => {
    expect(parseLength(value)).toBe(expected);
  });
});
