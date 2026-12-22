import { memo } from "react";
import { drawCornerMarks, drawFoldLines, drawOutlines, slotTransform } from "../../Helpers/printCards.helpers";
import { getSlotName } from "../../Helpers/printCapture.helpers";
import { CardRenderer } from "./CardRenderer";

const RULER_LENGTH = 100;
const RULER_STEPS = Array.from({ length: 11 }, (_, index) => index * 10);

const Lines = ({ page, path, className }) =>
  path ? (
    <svg className={`print-lines ${className}`} viewBox={`0 0 ${page.width} ${page.height}`} aria-hidden="true">
      <path d={path} />
    </svg>
  ) : null;

const Ruler = ({ page }) => {
  const left = (page.width - RULER_LENGTH) / 2;
  const base = page.height - 6;
  return (
    <svg className="print-lines print-ruler" viewBox={`0 0 ${page.width} ${page.height}`} aria-hidden="true">
      <rect x={left - 3} y={base - 9} width={RULER_LENGTH + 6} height={11} />
      <path d={`M${left} ${base}h${RULER_LENGTH}${RULER_STEPS.map((step) => `M${left + step} ${base}v-3`).join("")}`} />
      <text x={page.width / 2} y={base - 4.5} textAnchor="middle">
        This line is 100 mm long
      </text>
    </svg>
  );
};

const SlotCard = memo(({ card, side, backgrounds }) => (
  <CardRenderer card={card} cardScaling={100} printSide={side} forcePrintSide backgrounds={backgrounds} />
));

SlotCard.displayName = "SlotCard";

export const PrintSheet = memo(({ page, sheet, side, slots, backgrounds, cutting, showRuler, isActive }) => {
  const isFront = side === "front";
  return (
    <div
      className={`print-sheet${isActive ? " print-sheet-active" : ""}`}
      aria-hidden={!isActive}
      style={{ width: `${page.width}mm`, height: `${page.height}mm` }}>
      {isFront && cutting === "marks" && (
        <Lines page={page} path={drawCornerMarks(sheet.cutBoxes)} className="print-cut-marks" />
      )}
      {slots.map((slot) => (
        <div
          key={`${slot.item.id}-${slot.side}`}
          className="print-slot"
          style={{ left: `${slot.x}mm`, top: `${slot.y}mm`, width: `${slot.width}mm`, height: `${slot.height}mm` }}>
          <div
            className="print-slot-card"
            data-slot={getSlotName(slot)}
            style={{
              width: `${slot.item.native.width}px`,
              height: `${slot.item.native.height}px`,
              transform: slotTransform(slot),
            }}>
            <SlotCard card={slot.item.card} side={slot.side} backgrounds={backgrounds} />
          </div>
        </div>
      ))}
      {isFront && cutting === "lines" && (
        <Lines page={page} path={drawOutlines(sheet.cutBoxes)} className="print-cut-lines" />
      )}
      {isFront && <Lines page={page} path={drawFoldLines(sheet.foldLines)} className="print-fold-lines" />}
      {showRuler && <Ruler page={page} />}
    </div>
  );
});

PrintSheet.displayName = "PrintSheet";
