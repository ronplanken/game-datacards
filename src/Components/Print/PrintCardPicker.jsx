import { Minus, Plus } from "lucide-react";
import { MAX_COPIES } from "../../Helpers/printCards.helpers";
import { PRINT_GROUPS } from "../../Helpers/printSheets.helpers";
import { GROUP_LABELS } from "./printLabels";
import { PrintSection } from "./PrintSection";

const CardRow = ({ name, copies, onChange }) => (
  <li className={copies ? "print-card-row" : "print-card-row print-card-row-off"}>
    <span className="print-card-name">{name}</span>
    <button
      type="button"
      aria-label={`One copy less of ${name}`}
      disabled={copies === 0}
      onClick={() => onChange(copies - 1)}>
      <Minus size={14} />
    </button>
    <span className="print-card-copies">{copies}</span>
    <button
      type="button"
      aria-label={`One copy more of ${name}`}
      disabled={copies === MAX_COPIES}
      onClick={() => onChange(copies + 1)}>
      <Plus size={14} />
    </button>
  </li>
);

export const PrintCardPicker = ({ entries, copies, onChange, onSetAll, collapsible }) => {
  const total = entries.reduce((sum, { key }) => sum + copies(key), 0);

  return (
    <PrintSection title="Cards" summary={`${total} to print`} collapsible={collapsible}>
      <div className="print-picker-actions">
        {!collapsible && <span>{total} to print</span>}
        <button type="button" onClick={() => onSetAll(1)}>
          One of each
        </button>
        <button type="button" onClick={() => onSetAll(0)}>
          None
        </button>
      </div>
      {PRINT_GROUPS.map((group) => {
        const rows = entries.filter((entry) => entry.group === group);
        return rows.length ? (
          <div key={group}>
            <h3 className="print-card-group">{GROUP_LABELS[group]}</h3>
            <ul className="print-card-list">
              {rows.map(({ key, card }) => (
                <CardRow
                  key={key}
                  name={card.name || "Untitled card"}
                  copies={copies(key)}
                  onChange={(value) => onChange(key, value)}
                />
              ))}
            </ul>
          </div>
        ) : null;
      })}
    </PrintSection>
  );
};
