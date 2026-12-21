const PAGE_SIZES = {
  A4: { height: "297mm", width: "210mm" },
  A5: { height: "210mm", width: "148mm" },
  "Letter (US)": { height: "11in", width: "8.5in" },
  "Half-letter (US)": { height: "8.5in", width: "5.5in" },
};

const CSS_LENGTH = /^\d*\.?\d+(mm|cm|in|px|pt|pc|q)$/i;
const FIT_TOLERANCE = 1;

export const MIN_CARD_SCALE = 25;
export const MAX_FIT_SCALE = 100;

export const getPageSize = (size, customSize, orientation) => {
  const pageSize = size === "custom" ? customSize : PAGE_SIZES[size] || PAGE_SIZES.A4;
  if (orientation === "landscape") {
    return { height: pageSize?.width, width: pageSize?.height };
  }
  return { height: pageSize?.height, width: pageSize?.width };
};

export const buildPageRule = ({ width, height }) => {
  const lengths = [width, height].map((length) => String(length ?? "").trim());
  if (!lengths.every((length) => CSS_LENGTH.test(length) && parseFloat(length) > 0)) {
    return "";
  }
  return `@page { size: ${lengths.join(" ")}; margin: 0; }`;
};

export const cardsFitPage = ({ width, height, cards, scale, rowGap = 0, columnGap = 0 }) => {
  const factor = scale / 100;
  let x = 0;
  let y = 0;
  let rowHeight = 0;

  return cards.every((card) => {
    const visibleWidth = card.width * factor;
    const visibleHeight = card.height * factor;
    const layoutWidth = card.scalesLayout ? visibleWidth : card.width;
    const layoutHeight = card.scalesLayout ? visibleHeight : card.height;

    if (x > 0 && x + layoutWidth > width + FIT_TOLERANCE) {
      x = 0;
      y += rowHeight + rowGap;
      rowHeight = 0;
    }

    const fits = x + visibleWidth <= width + FIT_TOLERANCE && y + visibleHeight <= height + FIT_TOLERANCE;
    x += layoutWidth + columnGap;
    rowHeight = Math.max(rowHeight, layoutHeight);
    return fits;
  });
};

export const findFittingScale = (pages, gaps) => {
  for (let scale = MAX_FIT_SCALE; scale >= MIN_CARD_SCALE; scale--) {
    if (pages.every((page) => cardsFitPage({ ...page, ...gaps, scale }))) {
      return scale;
    }
  }
  return null;
};

export const measureCard = (element, scale) => {
  const inlineWidth = parseFloat(element.style.width);
  const inlineHeight = parseFloat(element.style.height);
  if (inlineWidth > 0 && inlineHeight > 0) {
    return { width: (inlineWidth * 100) / scale, height: (inlineHeight * 100) / scale, scalesLayout: true };
  }

  const inner = [...element.children].flatMap((child) => [child, ...child.children]);
  const largest = (property) => Math.max(0, ...inner.map((node) => node[property] || 0));
  return {
    width: largest("offsetWidth"),
    height: largest("offsetHeight"),
    scalesLayout: Boolean(element.style.zoom),
  };
};

export const measurePages = (container, { scale, padding = 0 }) =>
  [...container.querySelectorAll(".print-page")].map((page) => ({
    width: page.clientWidth - padding * 2,
    height: page.clientHeight - padding * 2,
    cards: [...page.children].map((element) => measureCard(element, scale)),
  }));
