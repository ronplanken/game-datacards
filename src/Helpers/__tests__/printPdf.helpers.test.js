import { describe, expect, it, vi } from "vitest";
import {
  buildPdfPages,
  createPrintPdf,
  getDefaultPdfName,
  getLowestDpi,
  getPixelScale,
  toPdfName,
} from "../printPdf.helpers";
import { fixedSize, planPrintJob } from "../printSheets.helpers";

const NATIVE = { width: 1077, height: 714 };
const SIZE = { width: 100, height: (100 * NATIVE.height) / NATIVE.width };
const JPEG = Uint8Array.from(
  atob(
    "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AR//Z",
  ),
  (character) => character.charCodeAt(0),
);

const makeItems = (count, hasBack = true) =>
  Array.from({ length: count }, (_, index) => ({
    id: `card${index}-0`,
    key: `card${index}`,
    group: "unit",
    hasBack,
    native: NATIVE,
  }));

const makePages = (items, settings) => {
  const job = { sizes: { unit: fixedSize(SIZE) }, cutting: "marks", pdfPages: "sheets", sides: "front", ...settings };
  return buildPdfPages(planPrintJob(items, job), job);
};

const keysOf = (pages) => pages.map(({ images }) => images.map(({ item, side }) => `${item.key} ${side}`));

describe("PDF pages", () => {
  it("copies the sheets of the preview", () => {
    const [front, back] = makePages(makeItems(2), { sides: "duplex", orientation: "portrait" });
    expect(front).toMatchObject({ width: 210, height: 297 });
    expect(front.images[0].width).toBeCloseTo(100);
    expect(front.cutMarks).toHaveLength(16);
    expect(back.cutMarks).toEqual([]);
    expect(back.images.map(({ side }) => side)).toEqual(["back", "back"]);
  });

  it("turns the box of a rotated card", () => {
    const items = makeItems(1);
    const slot = { item: items[0], side: "front", rotation: 90, scale: 0.1, x: 10, y: 20, width: 80, height: 120 };
    const plan = { width: 210, height: 297, sheets: [{ front: [slot], back: [], cutBoxes: [slot], foldLines: [] }] };
    const [{ images, cutBoxes }] = buildPdfPages(plan, { pdfPages: "sheets", sides: "front", cutting: "lines" });
    expect(images[0].width).toBeCloseTo(71.4);
    expect(images[0].height).toBeCloseTo(107.7);
    expect(images[0].x + images[0].width / 2).toBeCloseTo(50);
    expect(images[0].y + images[0].height / 2).toBeCloseTo(80);
    expect(cutBoxes).toHaveLength(1);
  });

  it("makes one page per card without cutting help", () => {
    const pages = makePages(makeItems(2), { pdfPages: "cards" });
    expect(keysOf(pages)).toEqual([["card0 front"], ["card1 front"]]);
    expect(pages[0].width).toBeCloseTo(100);
    expect(pages[0].height).toBeCloseTo(SIZE.height);
    expect(pages[0].images[0]).toMatchObject({ rotation: 0 });
    expect(pages[0].cutMarks).toEqual([]);
  });

  it.each(["duplex", "fold"])("puts every back after its front for %s", (sides) => {
    const pages = makePages(makeItems(2), { pdfPages: "cards", sides });
    expect(keysOf(pages)).toEqual([["card0 front"], ["card0 back"], ["card1 front"], ["card1 back"]]);
    expect(pages.every(({ images }) => images[0].rotation === 0)).toBe(true);
  });

  it("adds an empty page for a card without a back when others have one", () => {
    const items = [makeItems(1, false)[0], { ...makeItems(1)[0], id: "b-0", key: "b" }];
    const pages = makePages(items, { pdfPages: "cards", sides: "duplex" });
    expect(keysOf(pages)).toEqual([["card0 front"], [], ["b front"], ["b back"]]);
  });

  it("only has backs when only backs are printed", () => {
    expect(keysOf(makePages(makeItems(2), { pdfPages: "cards", sides: "back" }))).toEqual([
      ["card0 back"],
      ["card1 back"],
    ]);
  });
});

describe("PDF file", () => {
  it("draws every card side once and gives the pages their size", async () => {
    const items = makeItems(1).flatMap((item) => [item, { ...item, id: "card0-1" }]);
    const pages = makePages(items, { pdfPages: "cards", sides: "duplex" });
    const drawCard = vi.fn().mockResolvedValue(JPEG);
    const onProgress = vi.fn();
    const blob = await createPrintPdf({ pages, title: "Army", dpi: 300, drawCard, onProgress });
    expect(drawCard).toHaveBeenCalledTimes(2);
    expect(onProgress).toHaveBeenLastCalledWith({ done: 2, total: 2 });
    const text = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsText(blob, "latin1");
    });
    expect(text.startsWith("%PDF")).toBe(true);
    const boxes = text.match(/\/MediaBox \[0 0 ([\d.]+)/g);
    expect(boxes).toHaveLength(4);
    expect(parseFloat(boxes[0].split(" ").pop())).toBeCloseTo((100 / 25.4) * 72, 0);
  });

  it("stops when it is cancelled", async () => {
    const controller = new AbortController();
    const drawCard = vi.fn(async () => {
      controller.abort();
      return JPEG;
    });
    const result = createPrintPdf({ pages: makePages(makeItems(3)), dpi: 300, drawCard, signal: controller.signal });
    await expect(result).rejects.toMatchObject({ name: "AbortError" });
    expect(drawCard).toHaveBeenCalledTimes(1);
  });

  it("follows the dpi up to the largest canvas", () => {
    const image = { item: { native: NATIVE }, scale: 190 / 1077 };
    expect(getPixelScale(image, 300) * 1077).toBeCloseTo((190 / 25.4) * 300);
    const capped = getPixelScale({ ...image, scale: 420 / 1077 }, 600);
    expect(capped * capped * 1077 * 714).toBeCloseTo(16000000);
    const large = { ...image, scale: 420 / 1077 };
    expect(getLowestDpi([{ images: [image, large] }], 600)).toBe(297);
    expect(getLowestDpi([{ images: [image, large] }, { images: [] }], 150)).toBe(150);
  });

  it("makes a safe file name", () => {
    expect(getDefaultPdfName("Vanguard Army")).toBe("vanguard-army.pdf");
    expect(toPdfName("a/b: c.PDF")).toBe("a-b- c.pdf");
    expect(toPdfName("  ")).toBe("datacards.pdf");
  });
});
