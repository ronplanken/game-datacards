import { useLayoutEffect, useRef, useState } from "react";
import { MM_PER_PX } from "../../Helpers/printSheets.helpers";
import { drawOutlines } from "../../Helpers/printCards.helpers";
import { PrintSheet } from "./PrintSheet";

const MAX_ZOOM = 1.5;

const usePreviewZoom = (page) => {
  const ref = useRef(null);
  const [area, setArea] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const element = ref.current;
    const measure = () => setArea({ width: element.clientWidth, height: element.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const fitted = Math.min((area.width * MM_PER_PX) / page.width, (area.height * MM_PER_PX) / page.height, MAX_ZOOM);
  return { ref, zoom: fitted > 0 ? fitted : 1 };
};

export const PrintPreview = ({ plan, sides, job, showRuler, active, onSelect, children }) => {
  const { ref, zoom } = usePreviewZoom(plan);
  const page = { width: plan.width, height: plan.height };

  return (
    <>
      <div className="print-stage" ref={ref}>
        {children}
        <div
          className="print-stage-sheets"
          style={{
            "--print-zoom": zoom,
            "--print-width": `${plan.sheets.length ? plan.width * zoom : 0}mm`,
            "--print-height": `${plan.sheets.length ? plan.height * zoom : 0}mm`,
          }}>
          {sides.map(({ sheet, side, slots }) => (
            <PrintSheet
              key={`${sheet}-${side}`}
              page={page}
              sheet={plan.sheets[sheet]}
              side={side}
              slots={slots}
              backgrounds={job.backgrounds}
              cutting={job.cutting}
              showRuler={showRuler && sheet === 0 && side === "front"}
              isActive={sheet === active.sheet && side === active.side}
            />
          ))}
        </div>
      </div>
      {plan.sheets.length > 1 && (
        <div className="print-strip" role="group" aria-label="Sheets">
          {plan.sheets.map((sheet, index) => (
            <button
              key={index}
              type="button"
              className="print-thumb"
              aria-label={`Show sheet ${index + 1}`}
              aria-pressed={index === active.sheet}
              onClick={() => onSelect(index)}>
              <svg viewBox={`0 0 ${plan.width} ${plan.height}`} aria-hidden="true">
                <path d={drawOutlines(sheet.cutBoxes)} />
              </svg>
              <span>{index + 1}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
};
