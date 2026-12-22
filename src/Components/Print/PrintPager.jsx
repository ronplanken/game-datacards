import { useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { drawOutlines } from "../../Helpers/printCards.helpers";
import { getVisibleRange } from "../../Helpers/virtualList.helpers";
import { ChoiceButtons } from "./PrintFields";

const FACE_OPTIONS = [
  { value: "front", label: "Front" },
  { value: "back", label: "Back" },
];
const THUMB_HEIGHT = 48;
const THUMB_MAX_WIDTH = 96;
const THUMB_PADDING = 16;
const THUMB_GAP = 8;

const SheetStrip = ({ plan, active, onSelect }) => {
  const ref = useRef(null);
  const [view, setView] = useState({ offset: 0, length: 0 });
  const total = plan.sheets.length;
  const pageWidth = Math.min((THUMB_HEIGHT * plan.width) / plan.height, THUMB_MAX_WIDTH);
  const thumbWidth = Math.round(pageWidth) + THUMB_PADDING;
  const step = thumbWidth + THUMB_GAP;

  const readView = () => setView({ offset: ref.current.scrollLeft, length: ref.current.clientWidth });

  useLayoutEffect(() => {
    readView();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(readView);
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const element = ref.current;
    const centered = active * step - (element.clientWidth - thumbWidth) / 2;
    element.scrollLeft = Math.max(0, centered);
  }, [active, step, thumbWidth, total]);

  const { start, end } = getVisibleRange({ ...view, step, total });

  return (
    <div className="print-strip" ref={ref} onScroll={readView}>
      <div className="print-strip-track" style={{ width: total * step - THUMB_GAP }}>
        {plan.sheets.slice(start, end).map(({ cutBoxes }, position) => {
          const index = start + position;
          return (
            <button
              key={index}
              type="button"
              className="print-thumb"
              style={{ left: index * step, width: thumbWidth }}
              aria-label={`Show sheet ${index + 1} of ${total}`}
              aria-pressed={index === active}
              onClick={() => onSelect(index)}>
              <svg viewBox={`0 0 ${plan.width} ${plan.height}`} aria-hidden="true">
                <path d={drawOutlines(cutBoxes)} />
              </svg>
              <span>{index + 1}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const PrintPager = ({ plan, active, hasBackSides, onChange }) => {
  const total = plan.sheets.length;
  const show = (sheet) => onChange({ ...active, sheet });

  if (total < 2 && !hasBackSides) return null;

  return (
    <div className="print-pager">
      {total > 1 && (
        <div className="print-pager-sheets" role="group" aria-label="Sheets">
          <button
            type="button"
            className="print-pager-step"
            aria-label="Previous sheet"
            disabled={active.sheet === 0}
            onClick={() => show(active.sheet - 1)}>
            <ChevronLeft size={20} />
          </button>
          <SheetStrip plan={plan} active={active.sheet} onSelect={show} />
          <button
            type="button"
            className="print-pager-step"
            aria-label="Next sheet"
            disabled={active.sheet === total - 1}
            onClick={() => show(active.sheet + 1)}>
            <ChevronRight size={20} />
          </button>
        </div>
      )}
      {hasBackSides && (
        <ChoiceButtons
          label="Side of the sheet"
          value={active.side}
          options={FACE_OPTIONS}
          onChange={(side) => onChange({ ...active, side })}
        />
      )}
    </div>
  );
};
