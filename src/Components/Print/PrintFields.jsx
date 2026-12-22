import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";

export const SelectField = ({ label, value, options, onChange }) => (
  <label className="print-field">
    <span>{label}</span>
    <div className="print-select">
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </div>
  </label>
);

export const useNumberInput = ({ value, min, max, onChange }) => {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => setDraft(String(value)), [value]);

  const change = (event) => {
    setDraft(event.target.value);
    const number = parseFloat(event.target.value);
    if (number >= min && number <= max) onChange(number);
  };

  return {
    type: "number",
    inputMode: "decimal",
    step: "any",
    min,
    max,
    value: draft,
    onChange: change,
    onBlur: () => setDraft(String(value)),
  };
};

export const NumberField = ({ label, ...field }) => {
  const input = useNumberInput(field);
  return (
    <label className="print-field">
      <span>{label}</span>
      <input {...input} />
    </label>
  );
};

export const ChoiceButtons = ({ label, value, options, onChange }) => (
  <div className="print-choices" role="group" aria-label={label}>
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        aria-pressed={option.value === value}
        onClick={() => onChange(option.value)}>
        {option.label}
      </button>
    ))}
  </div>
);
