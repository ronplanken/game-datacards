import { ChevronLeft, ChevronRight } from "lucide-react";
import { ChoiceButtons, useNumberInput } from "./PrintFields";

const FACE_OPTIONS = [
  { value: "front", label: "Front" },
  { value: "back", label: "Back" },
];

export const PrintPager = ({ total, active, hasBackSides, onChange }) => {
  const show = (sheet) => onChange({ ...active, sheet });
  const input = useNumberInput({
    value: active.sheet + 1,
    min: 1,
    max: total,
    onChange: (number) => show(Math.floor(number) - 1),
  });

  if (total < 2 && !hasBackSides) return null;

  return (
    <div className="print-pager" role="group" aria-label="Sheets">
      {total > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous sheet"
            disabled={active.sheet === 0}
            onClick={() => show(active.sheet - 1)}>
            <ChevronLeft size={16} />
          </button>
          <label>
            Sheet
            <input {...input} inputMode="numeric" step={1} aria-label="Sheet number" />
            of {total}
          </label>
          <button
            type="button"
            aria-label="Next sheet"
            disabled={active.sheet === total - 1}
            onClick={() => show(active.sheet + 1)}>
            <ChevronRight size={16} />
          </button>
        </>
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
