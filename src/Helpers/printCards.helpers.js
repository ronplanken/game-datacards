import { CARD_SIZES, MM_PER_PX, fitSize, fixedSize, orientLike, scaleSize } from "./printSheets.helpers";

const TWO_SIDED_SOURCES = ["40k-10e", "40k-11e"];
const POINTS_PER_MM = 72 / 25.4;
const MARK_OFFSET = 0.8;
const MARK_LENGTH = 3;
const FIT_COUNTS = [1, 2, 4, 6, 9];

export const MAX_COPIES = 20;
export const SMALL_TEXT_POINTS = 4;
export const MIN_SCALE = 10;
export const MAX_SCALE = 300;

export const getCategoryCards = (category, categories = []) => {
  if (!category) return [];
  const cards = category.cards || [];
  if (category.type === "list") return cards;
  return [
    ...cards,
    ...categories.filter(({ parentId }) => parentId === category.uuid).flatMap((child) => child.cards || []),
  ];
};

export const hasPrintableBack = (card, showCardsAsDoubleSided) =>
  !showCardsAsDoubleSided &&
  TWO_SIDED_SOURCES.includes(card?.source) &&
  card.cardType === "DataCard" &&
  !card.templateId &&
  card.variant !== "full" &&
  !(card.source === "40k-10e" && card.variant === "basic");

const hasOwnText = (element) =>
  [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim());

export const findSmallestText = (element) => {
  const sizes = [...element.querySelectorAll("*")]
    .filter(hasOwnText)
    .map((node) => parseFloat(getComputedStyle(node).fontSize))
    .filter((size) => size > 0);
  return sizes.length ? Math.min(...sizes) : null;
};

export const describePrintedSize = (sheets, group) => {
  const slots = sheets.flatMap(({ front }) => front).filter(({ item }) => item.group === group);
  if (!slots.length) return null;
  const textSizes = slots
    .filter(({ item }) => item.smallestText)
    .map(({ item, scale }) => item.smallestText * scale * POINTS_PER_MM);
  return {
    width: Math.round(Math.min(...slots.map(({ item, scale }) => item.native.width * scale))),
    textPoints: textSizes.length ? Math.min(...textSizes) : null,
  };
};

export const buildPageRule = ({ width, height }) => `@page { size: ${width}mm ${height}mm; margin: 0; }`;

export const getPrintSides = (plan) => {
  const hasBacks = plan.sheets.some(({ back }) => back.length > 0);
  return plan.sheets.flatMap((sheet, index) => {
    const front = { sheet: index, side: "front", slots: sheet.front };
    if (!hasBacks || (index === plan.sheets.length - 1 && !sheet.back.length)) return [front];
    return [front, { sheet: index, side: "back", slots: sheet.back }];
  });
};

export const getCornerMarks = (boxes) =>
  boxes.flatMap(({ x, y, width, height }) =>
    [
      [x, y, -1, -1],
      [x + width, y, 1, -1],
      [x, y + height, -1, 1],
      [x + width, y + height, 1, 1],
    ].flatMap(([left, top, right, down]) => [
      { x: left + right * MARK_OFFSET, y: top, dx: right * MARK_LENGTH, dy: 0 },
      { x: left, y: top + down * MARK_OFFSET, dx: 0, dy: down * MARK_LENGTH },
    ]),
  );

export const drawCornerMarks = (boxes) =>
  getCornerMarks(boxes)
    .map(({ x, y, dx, dy }) => `M${x} ${y}${dx ? `h${dx}` : `v${dy}`}`)
    .join("");

export const drawOutlines = (boxes) =>
  boxes.map(({ x, y, width, height }) => `M${x} ${y}h${width}v${height}h${-width}z`).join("");

export const drawFoldLines = (lines) => lines.map(({ x1, y1, x2, y2 }) => `M${x1} ${y1}L${x2} ${y2}`).join("");

export const slotTransform = ({ rotation, scale }) =>
  `translate(-50%, -50%) rotate(${rotation}deg) scale(${scale / MM_PER_PX})`;

export const getSizeOptions = (native) => [
  ...Object.entries(CARD_SIZES).map(([value, size]) => {
    const { width, height } = orientLike(size, native);
    return { value, label: `${size.label}, ${width} x ${height} mm` };
  }),
  ...FIT_COUNTS.map((count) => ({ value: `fit${count}`, label: `Largest, ${count} per sheet` })),
  { value: "perSheet", label: "Other number per sheet" },
  { value: "custom", label: "Custom size in mm" },
  { value: "scale", label: "Scale in percent" },
];

export const getSizeKey = (size) => {
  if (size.type === "scale") return "scale";
  if (size.type === "fit") {
    return !size.custom && FIT_COUNTS.includes(size.perSheet) ? `fit${size.perSheet}` : "perSheet";
  }
  const known = Object.entries(CARD_SIZES).find(
    ([, { width, height }]) => !size.custom && width === size.width && height === size.height,
  );
  return known ? known[0] : "custom";
};

export const parseSizeKey = (key, current, native) => {
  if (key.startsWith("fit")) return fitSize(Number(key.slice(3)));
  if (key === "perSheet") return { ...fitSize(current.perSheet ?? 3), custom: true };
  if (CARD_SIZES[key]) return fixedSize(CARD_SIZES[key]);
  const size = orientLike(current.type === "fixed" ? current : CARD_SIZES.official, native);
  if (key === "custom") return { ...fixedSize(size), custom: true };
  const share = Math.min(size.width / native.width, size.height / native.height) / MM_PER_PX;
  return scaleSize(Math.max(MIN_SCALE, Math.min(MAX_SCALE, Math.floor(share * 100))));
};
