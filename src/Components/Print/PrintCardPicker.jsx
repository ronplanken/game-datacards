import { useState } from "react";
import { Checkbox } from "antd";
import classNames from "classnames";
import { ChevronDown, ChevronRight, Minus, Plus } from "lucide-react";
import { MAX_COPIES } from "../../Helpers/printCards.helpers";
import { PRINT_GROUPS } from "../../Helpers/printSheets.helpers";
import { Datacard10e } from "../../Icons/Datacard10e";
import { Enhancement } from "../../Icons/Enhancement";
import { Rule } from "../../Icons/Rule";
import { Stratagem } from "../../Icons/Stratagem";
import { GROUP_LABELS, SHORT_GROUP_LABELS } from "./printLabels";

const GROUP_ICONS = { unit: Datacard10e, stratagem: Stratagem, enhancement: Enhancement, rule: Rule };

const SelectAll = ({ label, children, entries, copies, onChange }) => {
  const count = entries.filter(({ key }) => copies(key) > 0).length;
  const toggle = ({ target }) =>
    onChange(Object.fromEntries(entries.map(({ key }) => [key, target.checked ? copies(key) || 1 : 0])));

  return (
    <Checkbox
      aria-label={label}
      checked={count > 0 && count === entries.length}
      indeterminate={count > 0 && count < entries.length}
      onChange={toggle}>
      {children}
    </Checkbox>
  );
};

const CardRow = ({ name, copies, isOnSheet, onChange, onShow }) => (
  <li className={classNames("print-tree-row", { selected: isOnSheet, "print-tree-row-off": !copies })}>
    <Checkbox
      aria-label={`Print ${name}`}
      checked={copies > 0}
      onChange={({ target }) => onChange(target.checked ? 1 : 0)}
    />
    <button type="button" className="print-tree-name" title={name} disabled={!copies} onClick={onShow}>
      <span>{name}</span>
    </button>
    <div className="print-tree-copies">
      <button
        type="button"
        aria-label={`One copy less of ${name}`}
        disabled={copies === 0}
        onClick={() => onChange(copies - 1)}>
        <Minus size={14} />
      </button>
      <span>{copies}</span>
      <button
        type="button"
        aria-label={`One copy more of ${name}`}
        disabled={copies === MAX_COPIES}
        onClick={() => onChange(copies + 1)}>
        <Plus size={14} />
      </button>
    </div>
  </li>
);

const CardGroup = ({ group, entries, copies, keysOnSheet, onChange, onShow }) => {
  const [isOpen, setIsOpen] = useState(true);
  const Icon = GROUP_ICONS[group];

  return (
    <div>
      <div className="print-tree-group">
        <SelectAll label={`Print all ${GROUP_LABELS[group]}`} entries={entries} copies={copies} onChange={onChange} />
        <button type="button" className="print-tree-name" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          <ChevronRight size={12} className="print-tree-toggle" aria-hidden="true" />
          <Icon />
          <span>{SHORT_GROUP_LABELS[group]}</span>
        </button>
        <span className="print-tree-count">{entries.length}</span>
      </div>
      {isOpen && (
        <ul>
          {entries.map(({ key, card }) => (
            <CardRow
              key={key}
              name={card.name || "Untitled card"}
              copies={copies(key)}
              isOnSheet={keysOnSheet.has(key)}
              onChange={(value) => onChange({ [key]: value })}
              onShow={() => onShow(key)}
            />
          ))}
        </ul>
      )}
    </div>
  );
};

export const PrintCardPicker = ({ entries, copies, keysOnSheet, onChange, onShow, collapsible }) => {
  const [isOpen, setIsOpen] = useState(false);
  const total = entries.reduce((sum, { key }) => sum + copies(key), 0);

  return (
    <>
      <div className="print-tree-all">
        <SelectAll entries={entries} copies={copies} onChange={onChange}>
          All cards
        </SelectAll>
        {collapsible ? (
          <button type="button" className="print-tree-open" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
            {total} to print
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        ) : (
          <span className="print-tree-count">{total} to print</span>
        )}
      </div>
      {(isOpen || !collapsible) && (
        <div className="print-tree">
          {PRINT_GROUPS.map((group) => {
            const rows = entries.filter((entry) => entry.group === group);
            return rows.length ? (
              <CardGroup
                key={group}
                group={group}
                entries={rows}
                copies={copies}
                keysOnSheet={keysOnSheet}
                onChange={onChange}
                onShow={onShow}
              />
            ) : null;
          })}
        </div>
      )}
    </>
  );
};
