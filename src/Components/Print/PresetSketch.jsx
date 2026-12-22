import { PRINT_PRESETS, planPrintJob } from "../../Helpers/printSheets.helpers";

const NATIVE_UNIT = { width: 1077, height: 714 };
const SAMPLE_COUNT = 24;

const planPreset = (preset) => {
  const items = Array.from({ length: SAMPLE_COUNT }, (_, id) => ({ id, group: "unit", native: NATIVE_UNIT }));
  return planPrintJob(items, { sizes: PRINT_PRESETS[preset].sizes });
};

export const PresetSketch = ({ preset, className }) => {
  const { width, height, sheets } = planPreset(preset);

  return (
    <svg className={className} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <rect width={width} height={height} rx={4} fill="#ffffff" />
      {sheets[0].front.map((slot, index) => (
        <g key={index}>
          <rect x={slot.x} y={slot.y} width={slot.width} height={slot.height} rx={3} fill="#cbd5e1" />
          <rect
            x={slot.x}
            y={slot.y}
            width={slot.rotation ? slot.width * 0.24 : slot.width}
            height={slot.rotation ? slot.height : slot.height * 0.24}
            rx={3}
            fill="#1e3a5f"
          />
        </g>
      ))}
    </svg>
  );
};
