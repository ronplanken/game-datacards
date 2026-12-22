export const MM_PER_PX = 25.4 / 96;
const EPSILON = 0.01;
const SAME_SIZE = 0.05;

export const PAPER_SIZES = {
  A3: { label: "A3", width: 297, height: 420 },
  A4: { label: "A4", width: 210, height: 297 },
  A5: { label: "A5", width: 148, height: 210 },
  A6: { label: "A6", width: 105, height: 148 },
  letter: { label: "Letter", width: 215.9, height: 279.4 },
  halfLetter: { label: "Half-letter", width: 139.7, height: 215.9 },
  legal: { label: "Legal", width: 215.9, height: 355.6 },
  tabloid: { label: "Tabloid", width: 279.4, height: 431.8 },
  photo13x18: { label: "Photo 13 x 18 cm", width: 127, height: 178 },
};

export const CARD_SIZES = {
  official: { label: "Official", width: 190, height: 126 },
  A5: { label: "A5", width: 210, height: 148 },
  A6: { label: "A6", width: 148, height: 105 },
  tarot: { label: "Tarot sleeve", width: 70, height: 120 },
  standard: { label: "Standard sleeve", width: 63, height: 88 },
};

export const PRINT_GROUPS = ["unit", "stratagem", "enhancement", "rule"];

const GROUP_BY_CARD_TYPE = {
  stratagem: "stratagem",
  enhancement: "enhancement",
  spell: "enhancement",
  psychic: "enhancement",
  secondary: "enhancement",
  rule: "rule",
};

const preset = (label, unit, small) => ({
  label,
  sizes: { unit, stratagem: small, enhancement: small, rule: small },
});

export const fixedSize = ({ width, height }) => ({ type: "fixed", width, height });
export const fitSize = (perSheet) => ({ type: "fit", perSheet });
export const scaleSize = (percent) => ({ type: "scale", percent });

export const PRINT_PRESETS = {
  official: preset("Official size", fixedSize(CARD_SIZES.official), fixedSize(CARD_SIZES.tarot)),
  fourPerSheet: preset("Four per sheet", fitSize(4), fitSize(4)),
  sleeves: preset("Card sleeves", fixedSize(CARD_SIZES.standard), fixedSize(CARD_SIZES.standard)),
  fullPage: preset("Full page", fitSize(1), fitSize(1)),
};

export const DEFAULT_PRINT_JOB = {
  paper: "A4",
  orientation: "auto",
  margin: 5,
  rowGap: 4,
  columnGap: 4,
  alignX: "center",
  alignY: "center",
  sides: "front",
  backgrounds: "standard",
  cutting: "marks",
  pdfDpi: 300,
  pdfPages: "sheets",
  backOffsets: {},
  sizes: PRINT_PRESETS.official.sizes,
};

export const getPrintGroup = (card) => GROUP_BY_CARD_TYPE[card?.cardType] || "unit";

const isLandscape = ({ width, height }) => width > height;

const getPaper = (paper) => (typeof paper === "string" ? PAPER_SIZES[paper] || PAPER_SIZES.A4 : paper);

export const orientLike = (size, native) =>
  isLandscape(size) === isLandscape(native) ? size : { width: size.height, height: size.width };

const buildGrid = (card, folded, rotated, columns, rows) => {
  const cutHeight = folded ? card.height * 2 : card.height;
  return {
    card,
    rotated,
    columns,
    rows,
    cellWidth: rotated ? cutHeight : card.width,
    cellHeight: rotated ? card.width : cutHeight,
  };
};

const findFixedGrid = (card, folded, area, { rowGap, columnGap }) => {
  if (!(card.width > 0 && card.height > 0)) return null;

  return [false, true].reduce((best, rotated) => {
    const { cellWidth, cellHeight } = buildGrid(card, folded, rotated, 1, 1);
    const columns = Math.floor((area.width + columnGap + EPSILON) / (cellWidth + columnGap));
    const rows = Math.floor((area.height + rowGap + EPSILON) / (cellHeight + rowGap));
    const capacity = Math.max(0, columns) * Math.max(0, rows);
    if (capacity === 0 || (best && capacity <= best.capacity)) return best;
    return { ...buildGrid(card, folded, rotated, columns, rows), capacity };
  }, null);
};

const findLargestGrid = (native, folded, area, { rowGap, columnGap }, perSheet) => {
  const capacity = Math.max(1, Math.floor(perSheet) || 1);
  const cutHeight = folded ? native.height * 2 : native.height;
  let best = null;

  for (let columns = 1; columns <= capacity; columns++) {
    const rows = Math.ceil(capacity / columns);
    for (const rotated of [false, true]) {
      const scale = Math.min(
        (area.width - (columns - 1) * columnGap) / columns / (rotated ? cutHeight : native.width),
        (area.height - (rows - 1) * rowGap) / rows / (rotated ? native.width : cutHeight),
      );
      if (scale > 0 && (!best || scale > best.scale + 1e-6)) {
        const card = { width: native.width * scale, height: native.height * scale };
        best = { ...buildGrid(card, folded, rotated, columns, rows), capacity, scale };
      }
    }
  }
  return best;
};

const tallest = (a, b) => (b.width / b.height < a.width / a.height ? b : a);

const groupIntoLanes = (items, sides) => {
  const lanes = new Map();
  items.forEach((item) => {
    const folded = sides === "fold" && Boolean(item.hasBack);
    const key = [item.group, isLandscape(item.native), folded].join("|");
    if (!lanes.has(key)) {
      lanes.set(key, { group: item.group, native: item.native, folded, items: [] });
    }
    const lane = lanes.get(key);
    lane.items.push(item);
    lane.native = tallest(lane.native, item.native);
  });
  return [...lanes.values()];
};

const scaleNative = ({ width, height }, percent) => {
  const scale = (percent / 100) * MM_PER_PX;
  return { width: width * scale, height: height * scale };
};

const findGrid = (lane, area, settings) => {
  const size = settings.sizes[lane.group];
  if (size.type === "fit") return findLargestGrid(lane.native, lane.folded, area, settings, size.perSheet);
  const card = size.type === "scale" ? scaleNative(lane.native, size.percent) : orientLike(size, lane.native);
  return findFixedGrid(card, lane.folded, area, settings);
};

const sharesSheet = (a, b) =>
  a.capacity === b.capacity &&
  a.columns === b.columns &&
  a.rows === b.rows &&
  Math.abs(a.cellWidth - b.cellWidth) < SAME_SIZE &&
  Math.abs(a.cellHeight - b.cellHeight) < SAME_SIZE;

const planOrientation = (lanes, page, settings) => {
  const area = { width: page.width - settings.margin * 2, height: page.height - settings.margin * 2 };
  const stacks = [];
  const unplaced = [];
  let cardScale = 0;
  let rotatedLanes = 0;

  lanes.forEach((lane) => {
    const grid = area.width > 0 && area.height > 0 ? findGrid(lane, area, settings) : null;
    if (!grid) {
      unplaced.push(...lane.items);
      return;
    }
    cardScale += grid.card.width / lane.native.width;
    rotatedLanes += grid.rotated ? 1 : 0;
    const entries = lane.items.map((item) => ({ item, grid, folded: lane.folded }));
    const stack = stacks.find((candidate) => sharesSheet(candidate.grid, grid));
    if (stack) {
      stack.entries.push(...entries);
    } else {
      stacks.push({ grid, entries });
    }
  });

  const sheets = stacks.flatMap(({ grid, entries }) =>
    Array.from({ length: Math.ceil(entries.length / grid.capacity) }, (_, index) => ({
      grid,
      entries: entries.slice(index * grid.capacity, (index + 1) * grid.capacity),
    })),
  );
  return { page, sheets, unplaced, cardScale, rotatedLanes };
};

const isBetterPlan = (plan, best) => {
  if (!best) return true;
  if (plan.unplaced.length !== best.unplaced.length) return plan.unplaced.length < best.unplaced.length;
  if (plan.sheets.length !== best.sheets.length) return plan.sheets.length < best.sheets.length;
  if (Math.abs(plan.cardScale - best.cardScale) > EPSILON) return plan.cardScale > best.cardScale;
  return plan.rotatedLanes < best.rotatedLanes;
};

const fitContent = (native, slot) => Math.min(slot.width / native.width, slot.height / native.height);

const ALIGN_SHARE = { left: 0, top: 0, center: 0.5, right: 1, bottom: 1 };

const alignGrid = (pageLength, gridLength, margin, align) =>
  margin + (pageLength - margin * 2 - gridLength) * (ALIGN_SHARE[align] ?? ALIGN_SHARE.center);

const placeCells = ({ grid, entries }, page, { rowGap, columnGap, margin, alignX, alignY }) => {
  const columns = Math.min(grid.columns, entries.length);
  const rows = Math.ceil(entries.length / grid.columns);
  const gridWidth = columns * grid.cellWidth + (columns - 1) * columnGap;
  const gridHeight = rows * grid.cellHeight + (rows - 1) * rowGap;
  const left = alignGrid(page.width, gridWidth, margin, alignX);
  const top = alignGrid(page.height, gridHeight, margin, alignY);
  return entries.map((entry, index) => ({
    ...entry,
    x: left + (index % grid.columns) * (grid.cellWidth + columnGap),
    y: top + Math.floor(index / grid.columns) * (grid.cellHeight + rowGap),
    width: grid.cellWidth,
    height: grid.cellHeight,
  }));
};

const toSlot = (cell, side, box, rotation) => ({
  item: cell.item,
  side,
  ...box,
  rotation,
  cardWidth: cell.grid.card.width,
  cardHeight: cell.grid.card.height,
  scale: fitContent(cell.item.native, cell.grid.card),
});

const foldCell = (cell) => {
  const { x, y, width, height } = cell;
  if (cell.grid.rotated) {
    const half = width / 2;
    return {
      slots: [
        toSlot(cell, "front", { x: x + half, y, width: half, height }, 90),
        toSlot(cell, "back", { x, y, width: half, height }, 270),
      ],
      foldLine: { x1: x + half, y1: y, x2: x + half, y2: y + height },
    };
  }
  const half = height / 2;
  return {
    slots: [
      toSlot(cell, "front", { x, y, width, height: half }, 0),
      toSlot(cell, "back", { x, y: y + half, width, height: half }, 180),
    ],
    foldLine: { x1: x, y1: y + half, x2: x + width, y2: y + half },
  };
};

export const NO_OFFSET = { x: 0, y: 0 };

export const getBackOffset = (job, orientation) => ({ ...NO_OFFSET, ...job.backOffsets?.[orientation] });

const mirrorCell = (cell, page, offset) => {
  const { x, y, width, height, grid } = cell;
  return toSlot(
    cell,
    "back",
    { x: page.width - x - width + offset.x, y: y + offset.y, width, height },
    grid.rotated ? 270 : 0,
  );
};

const buildSheet = (sheet, page, settings) => {
  const cells = placeCells(sheet, page, settings);
  const folds = cells.filter((cell) => cell.folded).map(foldCell);
  const flat = cells.filter((cell) => !cell.folded);
  const visibleSide = (item) => (settings.sides === "back" && item.hasBack ? "back" : "front");

  return {
    front: [
      ...folds.flatMap((fold) => fold.slots),
      ...flat.map(({ x, y, width, height, ...cell }) =>
        toSlot(cell, visibleSide(cell.item), { x, y, width, height }, cell.grid.rotated ? 90 : 0),
      ),
    ],
    back:
      settings.sides === "duplex"
        ? cells
            .filter((cell) => cell.item.hasBack)
            .map((cell) => mirrorCell(cell, page, getBackOffset(settings, page.orientation)))
        : [],
    cutBoxes: cells.map(({ x, y, width, height }) => ({ x, y, width, height })),
    foldLines: folds.map((fold) => fold.foldLine),
  };
};

export const withPrintDefaults = (job) => ({
  ...DEFAULT_PRINT_JOB,
  ...job,
  sizes: { ...DEFAULT_PRINT_JOB.sizes, ...job?.sizes },
});

export const planPrintJob = (items, jobSettings = {}) => {
  const settings = withPrintDefaults(jobSettings);
  const paper = getPaper(settings.paper);
  const short = Math.min(paper.width, paper.height);
  const long = Math.max(paper.width, paper.height);
  const pages = {
    portrait: { orientation: "portrait", width: short, height: long },
    landscape: { orientation: "landscape", width: long, height: short },
  };
  const candidates = pages[settings.orientation] ? [pages[settings.orientation]] : [pages.portrait, pages.landscape];
  const lanes = groupIntoLanes(items, settings.sides);
  const plan = candidates
    .map((page) => planOrientation(lanes, page, settings))
    .reduce((best, candidate) => (isBetterPlan(candidate, best) ? candidate : best), null);

  return {
    ...plan.page,
    flipEdge: settings.sides === "duplex" ? (plan.page.orientation === "portrait" ? "long" : "short") : null,
    sheets: plan.sheets.map((sheet) => buildSheet(sheet, plan.page, settings)),
    unplaced: plan.unplaced,
  };
};

const LEGACY_PAPER = {
  A4: "A4",
  A5: "A5",
  "Letter (US)": "letter",
  "Half-letter (US)": "halfLetter",
};

const LEGACY_SIDES = { front: "front", back: "back", frontAndBack: "duplex" };

const MM_PER_UNIT = { mm: 1, cm: 10, in: 25.4, px: MM_PER_PX, pt: 25.4 / 72, pc: 25.4 / 6, q: 0.25 };

const round = (value) => Math.round(value * 10) / 10;

export const parseLength = (value) => {
  const [, amount, unit] = /^\s*(\d*\.?\d+)\s*(mm|cm|in|px|pt|pc|q)\s*$/i.exec(value ?? "") || [];
  const length = parseFloat(amount) * MM_PER_UNIT[unit?.toLowerCase()];
  return length > 0 ? round(length) : null;
};

const migratePaper = ({ pageSize, customSize }) => {
  if (pageSize !== "custom") return LEGACY_PAPER[pageSize] || DEFAULT_PRINT_JOB.paper;
  const width = parseLength(customSize?.width);
  const height = parseLength(customSize?.height);
  return width && height ? { width, height } : DEFAULT_PRINT_JOB.paper;
};

const migrateOrientation = ({ pageSize, pageOrientation, customSize }) => {
  if (!pageOrientation) return DEFAULT_PRINT_JOB.orientation;
  const isWide = pageSize === "custom" && parseLength(customSize?.width) > parseLength(customSize?.height);
  return (pageOrientation === "landscape") !== isWide ? "landscape" : "portrait";
};

const migrateSizes = ({ cardScaling, cardsPerPage }) => {
  const size = cardScaling ? scaleSize(cardScaling) : fitSize(cardsPerPage || 1);
  return Object.fromEntries(PRINT_GROUPS.map((group) => [group, size]));
};

const LEGACY_ALIGN_X = { "flex-start": "left", "flex-end": "right" };
const LEGACY_ALIGN_Y = { "flex-end": "bottom" };

const LEGACY_DEFAULTS = {
  pageSize: "A4",
  pageOrientation: "portrait",
  print_side: "front",
  backgrounds: "standard",
  cardAlignment: "space-evenly",
  verticalAlignment: "flex-start",
};
const LEGACY_IGNORED = ["customSize", "force_print_side"];

const isUntouched = (legacy) =>
  Object.entries(legacy).every(
    ([key, value]) => !value || LEGACY_IGNORED.includes(key) || LEGACY_DEFAULTS[key] === value,
  );

export const migratePrintSettings = (legacy) => {
  if (!legacy || isUntouched(legacy)) return DEFAULT_PRINT_JOB;
  return {
    ...DEFAULT_PRINT_JOB,
    paper: migratePaper(legacy),
    orientation: migrateOrientation(legacy),
    margin: round((legacy.pagePadding || 0) * MM_PER_PX),
    rowGap: round((legacy.rowGap || 0) * MM_PER_PX),
    columnGap: round((legacy.columnGap || 0) * MM_PER_PX),
    alignX: LEGACY_ALIGN_X[legacy.cardAlignment] || DEFAULT_PRINT_JOB.alignX,
    alignY: LEGACY_ALIGN_Y[legacy.verticalAlignment] || DEFAULT_PRINT_JOB.alignY,
    sides: LEGACY_SIDES[legacy.print_side] || DEFAULT_PRINT_JOB.sides,
    backgrounds: legacy.backgrounds || DEFAULT_PRINT_JOB.backgrounds,
    sizes: migrateSizes(legacy),
  };
};
