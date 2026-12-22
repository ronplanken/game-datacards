import { Button } from "antd";
import {
  MAX_SCALE,
  MIN_SCALE,
  SMALL_TEXT_POINTS,
  describePrintedSize,
  getSizeKey,
  getSizeOptions,
  parseSizeKey,
} from "../../Helpers/printCards.helpers";
import { PAPER_SIZES, PRINT_GROUPS, PRINT_PRESETS, getBackOffset } from "../../Helpers/printSheets.helpers";
import { ChoiceButtons, NumberField, SelectField } from "./PrintFields";
import { PrintSection } from "./PrintSection";
import {
  ALIGN_X_OPTIONS,
  ALIGN_Y_OPTIONS,
  COLOUR_OPTIONS,
  CUTTING_OPTIONS,
  ORIENTATION_OPTIONS,
  PAPER_OPTIONS,
  PRESET_DETAILS,
  SHORT_GROUP_LABELS,
  SIDE_OPTIONS,
  describeOffset,
  describePaper,
  findLabel,
} from "./printLabels";

const sameSize = (a, b) =>
  a.type === b.type &&
  a.perSheet === b.perSheet &&
  a.percent === b.percent &&
  a.width === b.width &&
  a.height === b.height;

const usesPreset = (sizes, preset) => PRINT_GROUPS.every((group) => sameSize(sizes[group], preset.sizes[group]));

const getSideHelp = (sides, flipEdge, hasBacks) => {
  if (sides !== "front" && !hasBacks) return "These cards have no separate back, so only the front is printed.";
  if (sides === "duplex") {
    return `Backs are placed behind their fronts. Choose flip on the ${flipEdge} edge in the print dialog.`;
  }
  if (sides === "fold") return "Front and back print on the same side. Cut out, fold on the orange line and glue.";
  if (sides === "back") return "Only backs are printed. Cards without a back print their front.";
  return "Only the front of each card is printed.";
};

const PrintedSize = ({ sheets, group }) => {
  const printed = describePrintedSize(sheets, group);
  if (!printed) return null;
  const isSmall = printed.textPoints !== null && printed.textPoints < SMALL_TEXT_POINTS;
  return (
    <p className={isSmall ? "print-help print-help-warning" : "print-help"}>
      Prints {printed.width} mm wide.
      {printed.textPoints !== null &&
        ` The smallest text is ${printed.textPoints.toFixed(1)} pt${isSmall ? ", which is hard to read" : ""}.`}
    </p>
  );
};

const PaperFields = ({ job, updateJob }) => {
  const isCustom = typeof job.paper !== "string";
  const { width, height } = isCustom ? job.paper : PAPER_SIZES[job.paper] || PAPER_SIZES.A4;
  const setPaper = (value) => updateJob({ paper: value === "custom" ? { width, height } : value });

  return (
    <div className="print-fields">
      <SelectField label="Size" value={isCustom ? "custom" : job.paper} options={PAPER_OPTIONS} onChange={setPaper} />
      <SelectField
        label="Orientation"
        value={job.orientation}
        options={ORIENTATION_OPTIONS}
        onChange={(orientation) => updateJob({ orientation })}
      />
      {isCustom && (
        <>
          <NumberField
            label="Paper width (mm)"
            value={width}
            min={50}
            max={1000}
            onChange={(value) => updateJob({ paper: { width: value, height } })}
          />
          <NumberField
            label="Paper height (mm)"
            value={height}
            min={50}
            max={1000}
            onChange={(value) => updateJob({ paper: { width, height: value } })}
          />
        </>
      )}
    </div>
  );
};

const CardSizeFields = ({ group, native, size, sheets, onChange }) => {
  const label = SHORT_GROUP_LABELS[group];
  const sizeKey = getSizeKey(size);

  return (
    <div>
      <SelectField
        label={label}
        value={sizeKey}
        options={getSizeOptions(native)}
        onChange={(key) => onChange(parseSizeKey(key, size, native))}
      />
      {sizeKey === "custom" && (
        <div className="print-fields print-fields-nested">
          <NumberField
            label={`${label} width (mm)`}
            value={size.width}
            min={20}
            max={500}
            onChange={(width) => onChange({ ...size, width })}
          />
          <NumberField
            label={`${label} height (mm)`}
            value={size.height}
            min={20}
            max={500}
            onChange={(height) => onChange({ ...size, height })}
          />
        </div>
      )}
      {sizeKey === "perSheet" && (
        <div className="print-fields print-fields-nested">
          <NumberField
            label={`${label} per sheet`}
            value={size.perSheet}
            min={1}
            max={20}
            onChange={(perSheet) => onChange({ ...size, perSheet: Math.floor(perSheet) })}
          />
        </div>
      )}
      {sizeKey === "scale" && (
        <div className="print-fields print-fields-nested">
          <NumberField
            label={`${label} scale (%)`}
            value={size.percent}
            min={MIN_SCALE}
            max={MAX_SCALE}
            onChange={(percent) => onChange({ ...size, percent })}
          />
        </div>
      )}
      <PrintedSize sheets={sheets} group={group} />
    </div>
  );
};

export const PrintSettingsPanel = ({ job, updateJob, plan, natives, hasBacks, collapsible, onAlign }) => {
  const groups = PRINT_GROUPS.filter((group) => natives[group]);
  const offset = getBackOffset(job, plan.orientation);
  const setSize = (group, size) => updateJob({ sizes: { ...job.sizes, [group]: size } });
  const firstSize =
    groups[0] && getSizeOptions(natives[groups[0]]).find(({ value }) => value === getSizeKey(job.sizes[groups[0]]));

  return (
    <>
      <PrintSection title="Start from">
        <div className="print-presets">
          {Object.entries(PRINT_PRESETS).map(([key, preset]) => (
            <button
              key={key}
              type="button"
              aria-pressed={usesPreset(job.sizes, preset)}
              onClick={() => updateJob({ sizes: preset.sizes })}>
              <strong>{preset.label}</strong>
              <span>{PRESET_DETAILS[key]}</span>
            </button>
          ))}
        </div>
      </PrintSection>

      <PrintSection
        title="Paper"
        summary={`${describePaper(job.paper)}, ${findLabel(ORIENTATION_OPTIONS, job.orientation).toLowerCase()}`}
        collapsible={collapsible}>
        <PaperFields job={job} updateJob={updateJob} />
      </PrintSection>

      {groups.length > 0 && (
        <PrintSection title="Card size" summary={firstSize?.label} collapsible={collapsible}>
          {groups.map((group) => (
            <CardSizeFields
              key={group}
              group={group}
              native={natives[group]}
              size={job.sizes[group]}
              sheets={plan.sheets}
              onChange={(size) => setSize(group, size)}
            />
          ))}
        </PrintSection>
      )}

      <PrintSection
        title="Position"
        summary={`${findLabel(ALIGN_X_OPTIONS, job.alignX)}, ${findLabel(ALIGN_Y_OPTIONS, job.alignY).toLowerCase()}`}
        collapsible={collapsible}>
        <div className="print-fields">
          <SelectField
            label="Horizontal"
            value={job.alignX}
            options={ALIGN_X_OPTIONS}
            onChange={(alignX) => updateJob({ alignX })}
          />
          <SelectField
            label="Vertical"
            value={job.alignY}
            options={ALIGN_Y_OPTIONS}
            onChange={(alignY) => updateJob({ alignY })}
          />
          <NumberField
            label="Column space (mm)"
            value={job.columnGap}
            min={0}
            max={30}
            onChange={(columnGap) => updateJob({ columnGap })}
          />
          <NumberField
            label="Row space (mm)"
            value={job.rowGap}
            min={0}
            max={30}
            onChange={(rowGap) => updateJob({ rowGap })}
          />
          <NumberField
            label="Page margin (mm)"
            value={job.margin}
            min={0}
            max={30}
            onChange={(margin) => updateJob({ margin })}
          />
        </div>
      </PrintSection>

      <PrintSection title="Sides" summary={findLabel(SIDE_OPTIONS, job.sides)} collapsible={collapsible}>
        <ChoiceButtons
          label="Sides"
          value={job.sides}
          options={SIDE_OPTIONS}
          onChange={(sides) => updateJob({ sides })}
        />
        <p className="print-help">{getSideHelp(job.sides, plan.flipEdge, hasBacks)}</p>
        {job.sides === "duplex" && hasBacks && (
          <>
            {describeOffset(offset) && <p className="print-help">{describeOffset(offset)}</p>}
            <Button onClick={onAlign}>Align front and back</Button>
          </>
        )}
      </PrintSection>

      <PrintSection
        title="Finish"
        summary={`${findLabel(COLOUR_OPTIONS, job.backgrounds)}, ${findLabel(CUTTING_OPTIONS, job.cutting).toLowerCase()}`}
        collapsible={collapsible}>
        <div className="print-fields">
          <SelectField
            label="Colour"
            value={job.backgrounds}
            options={COLOUR_OPTIONS}
            onChange={(backgrounds) => updateJob({ backgrounds })}
          />
          <SelectField
            label="Cutting help"
            value={job.cutting}
            options={CUTTING_OPTIONS}
            onChange={(cutting) => updateJob({ cutting })}
          />
        </div>
      </PrintSection>
    </>
  );
};
