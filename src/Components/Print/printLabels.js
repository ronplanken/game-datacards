import { PAPER_SIZES } from "../../Helpers/printSheets.helpers";

export const ALIGN_RANGE = 10;

export const GROUP_LABELS = {
  unit: "Units",
  stratagem: "Stratagems",
  enhancement: "Enhancements and other cards",
  rule: "Rules",
};

export const SHORT_GROUP_LABELS = { ...GROUP_LABELS, enhancement: "Other cards" };

export const PRESET_DETAILS = {
  official: "Units 190 x 126 mm",
  fourPerSheet: "Saves paper",
  sleeves: "63 x 88 mm",
  fullPage: "One large card",
};

export const ORIENTATION_OPTIONS = [
  { value: "auto", label: "Automatic" },
  { value: "portrait", label: "Portrait" },
  { value: "landscape", label: "Landscape" },
];

export const ALIGN_X_OPTIONS = [
  { value: "left", label: "Left" },
  { value: "center", label: "Center" },
  { value: "right", label: "Right" },
];

export const ALIGN_Y_OPTIONS = [
  { value: "top", label: "Top" },
  { value: "center", label: "Center" },
  { value: "bottom", label: "Bottom" },
];

export const SIDE_OPTIONS = [
  { value: "front", label: "Front only" },
  { value: "back", label: "Back only" },
  { value: "duplex", label: "Two-sided" },
  { value: "fold", label: "Fold over" },
];

export const COLOUR_OPTIONS = [
  { value: "standard", label: "Full colour" },
  { value: "light", label: "Light" },
  { value: "colourprint", label: "Colour ink saver" },
  { value: "greyprint", label: "Greyscale ink saver" },
];

export const CUTTING_OPTIONS = [
  { value: "marks", label: "Corner marks" },
  { value: "lines", label: "Full outline" },
  { value: "none", label: "None" },
];

export const PAPER_OPTIONS = [
  ...Object.entries(PAPER_SIZES).map(([value, { label }]) => ({ value, label })),
  { value: "custom", label: "Custom size" },
];

export const findLabel = (options, value) => options.find((option) => option.value === value)?.label ?? "";

export const describePaper = (paper) =>
  typeof paper === "string"
    ? (PAPER_SIZES[paper]?.label ?? PAPER_SIZES.A4.label)
    : `${paper.width} x ${paper.height} mm`;

export const describeSheets = (plan, paper) =>
  `${plan.sheets.length} ${plan.sheets.length === 1 ? "sheet" : "sheets"} of ${describePaper(paper)}, ${plan.orientation}`;

export const describeOffset = ({ x, y }) =>
  x || y ? `Backs are moved ${x.toFixed(1)} mm horizontally and ${y.toFixed(1)} mm vertically.` : "";
