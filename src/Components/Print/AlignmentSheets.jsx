import { ALIGN_RANGE } from "./printLabels";

const STEPS = Array.from({ length: ALIGN_RANGE * 2 + 1 }, (_, index) => index - ALIGN_RANGE);

const getTickLength = (step) => (step % 5 === 0 ? 3 : 1.5);

export const AlignScale = () => (
  <g className="print-align-scale">
    <path d={`M${-ALIGN_RANGE} 0H${ALIGN_RANGE}M0 ${-ALIGN_RANGE}V${ALIGN_RANGE}`} />
    <path d={STEPS.map((step) => `M${step} 0v${getTickLength(step)}M0 ${step}h${getTickLength(step)}`).join("")} />
    {STEPS.filter((step) => step % 5 === 0 && step !== 0).map((step) => (
      <g key={step}>
        <text x={step} y={-1} textAnchor="middle">
          {step}
        </text>
        <text x={3.8} y={step + 1}>
          {step}
        </text>
      </g>
    ))}
  </g>
);

export const AlignCross = ({ x = 0, y = 0 }) => (
  <path className="print-align-cross" d={`M${x - 25} ${y}h50M${x} ${y - 25}v50`} />
);

const AlignSheet = ({ page, title, text, children }) => (
  <div className="print-sheet print-align-sheet" style={{ width: `${page.width}mm`, height: `${page.height}mm` }}>
    <svg className="print-lines" viewBox={`0 0 ${page.width} ${page.height}`}>
      <text className="print-align-title" x={page.width / 2} y={14} textAnchor="middle">
        {title}
      </text>
      <text className="print-align-text" x={page.width / 2} y={20} textAnchor="middle">
        {text}
      </text>
      <g transform={`translate(${page.width / 2} ${page.height / 2})`}>{children}</g>
    </svg>
  </div>
);

export const AlignmentSheets = ({ page }) => (
  <div className="print-align-sheets" aria-hidden="true">
    <AlignSheet page={page} title="Front" text="Turn this sheet over like a page in a book.">
      <AlignCross />
    </AlignSheet>
    <AlignSheet page={page} title="Back" text="Hold this side up to a light and read where the black lines cross.">
      <AlignScale />
    </AlignSheet>
  </div>
);
