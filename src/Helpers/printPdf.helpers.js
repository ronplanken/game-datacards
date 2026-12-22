import { getCornerMarks, getPrintSides } from "./printCards.helpers";

const MM_PER_INCH = 25.4;
const MAX_CANVAS_PIXELS = 16000000;
const CUT_COLOUR = "#111111";
const FOLD_COLOUR = "#d4380d";

export const PDF_DPI_OPTIONS = [
  { value: 150, label: "Small file, 150 dpi" },
  { value: 300, label: "Print, 300 dpi" },
  { value: 600, label: "Print shop, 600 dpi" },
];

export const PDF_PAGE_OPTIONS = [
  { value: "sheets", label: "Sheets, as in the preview" },
  { value: "cards", label: "One card per page, cut to card size" },
];

const toImage = ({ item, side, rotation, scale }, box) => {
  const isTurned = rotation % 180 !== 0;
  const cardWidth = item.native.width * scale;
  const cardHeight = item.native.height * scale;
  const width = isTurned ? cardHeight : cardWidth;
  const height = isTurned ? cardWidth : cardHeight;
  return {
    key: [item.key, side, rotation, scale.toFixed(5)].join("|"),
    item,
    side,
    rotation,
    scale,
    x: box.x + (box.width - width) / 2,
    y: box.y + (box.height - height) / 2,
    width,
    height,
  };
};

const buildSheetPages = (plan, cutting) =>
  getPrintSides(plan).map(({ sheet, side, slots }) => {
    const { cutBoxes, foldLines } = plan.sheets[sheet];
    const isFront = side === "front";
    return {
      width: plan.width,
      height: plan.height,
      images: slots.map((slot) => toImage(slot, slot)),
      cutMarks: isFront && cutting === "marks" ? getCornerMarks(cutBoxes) : [],
      cutBoxes: isFront && cutting === "lines" ? cutBoxes : [],
      foldLines: isFront ? foldLines : [],
    };
  });

const toCardPage = (slot, { cardWidth: width, cardHeight: height }) => ({
  width,
  height,
  images: slot ? [toImage({ ...slot, rotation: 0 }, { x: 0, y: 0, width, height })] : [],
  cutMarks: [],
  cutBoxes: [],
  foldLines: [],
});

const buildCardPages = (plan, sides) => {
  const cards = plan.sheets.flatMap(({ front, back }) => {
    const backs = [...front, ...back].filter(({ side }) => side === "back");
    if (sides === "back") return front.map((slot) => [slot]);
    return front
      .filter(({ side }) => side === "front")
      .map((slot) => [slot, backs.find(({ item }) => item.id === slot.item.id)]);
  });
  const hasBacks = cards.some(([, back]) => back);
  return cards.flatMap(([front, back]) =>
    hasBacks ? [toCardPage(front, front), toCardPage(back, front)] : [toCardPage(front, front)],
  );
};

export const buildPdfPages = (plan, { pdfPages, sides, cutting }) =>
  pdfPages === "cards" ? buildCardPages(plan, sides) : buildSheetPages(plan, cutting);

export const getPixelScale = ({ item, scale }, dpi) => {
  const wanted = (scale * dpi) / MM_PER_INCH;
  return Math.min(wanted, Math.sqrt(MAX_CANVAS_PIXELS / (item.native.width * item.native.height)));
};

export const getLowestDpi = (pages, dpi) =>
  Math.floor(
    Math.min(
      dpi,
      ...pages.flatMap(({ images }) => images.map((image) => (getPixelScale(image, dpi) / image.scale) * MM_PER_INCH)),
    ) + 0.01,
  );

export const toPdfName = (name) => {
  const cleaned = (name ?? "")
    .replace(/\.pdf\s*$/i, "")
    .replace(/[/\\:*?"<>|]/g, "-")
    .trim();
  return `${cleaned || "datacards"}.pdf`;
};

export const getDefaultPdfName = (name) => toPdfName(name).toLowerCase().replace(/\s+/g, "-");

const throwIfAborted = (signal) => {
  if (signal?.aborted) throw new DOMException("The PDF was cancelled", "AbortError");
};

const drawPageLines = (pdf, { cutBoxes, foldLines }) => {
  pdf.setDrawColor(CUT_COLOUR).setLineWidth(0.25);
  cutBoxes.forEach(({ x, y, width, height }) => pdf.rect(x, y, width, height));
  if (!foldLines.length) return;
  pdf.setDrawColor(FOLD_COLOUR).setLineWidth(0.4).setLineDashPattern([3, 2], 0);
  foldLines.forEach(({ x1, y1, x2, y2 }) => pdf.line(x1, y1, x2, y2));
  pdf.setLineDashPattern([], 0);
};

const drawCutMarks = (pdf, marks) => {
  pdf.setDrawColor(CUT_COLOUR).setLineWidth(0.25);
  marks.forEach(({ x, y, dx, dy }) => pdf.line(x, y, x + dx, y + dy));
};

const getFormat = ({ width, height }) => ({
  format: [width, height],
  orientation: width > height ? "landscape" : "portrait",
});

export const createPrintPdf = async ({ pages, title, dpi, drawCard, signal, onProgress }) => {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", compress: true, ...getFormat(pages[0]) });
  pdf.setProperties({ title });

  const total = new Set(pages.flatMap(({ images }) => images.map(({ key }) => key))).size;
  const drawn = new Map();
  onProgress?.({ done: 0, total });

  for (const [index, page] of pages.entries()) {
    if (index > 0) {
      const { format, orientation } = getFormat(page);
      pdf.addPage(format, orientation);
    }
    drawCutMarks(pdf, page.cutMarks);
    for (const image of page.images) {
      throwIfAborted(signal);
      if (!drawn.has(image.key)) {
        drawn.set(image.key, await drawCard(image, getPixelScale(image, dpi)));
        throwIfAborted(signal);
        onProgress?.({ done: drawn.size, total });
      }
      pdf.addImage(drawn.get(image.key), "JPEG", image.x, image.y, image.width, image.height, image.key, "NONE");
    }
    drawPageLines(pdf, page);
  }
  return pdf.output("blob");
};
