import { useEffect, useState } from "react";
import { Button, Modal } from "antd";
import { Minus, Plus } from "lucide-react";
import { AlignCross, AlignScale } from "./AlignmentSheets";
import { ALIGN_RANGE } from "./printLabels";

const STEP = 0.5;

const OffsetField = ({ label, value, onChange }) => (
  <div className="print-offset" role="group" aria-label={label}>
    <span>{label}</span>
    <div>
      <button
        type="button"
        aria-label={`${label}, lower`}
        disabled={value <= -ALIGN_RANGE}
        onClick={() => onChange(value - STEP)}>
        <Minus size={16} />
      </button>
      <output>{value.toFixed(1)} mm</output>
      <button
        type="button"
        aria-label={`${label}, higher`}
        disabled={value >= ALIGN_RANGE}
        onClick={() => onChange(value + STEP)}>
        <Plus size={16} />
      </button>
    </div>
  </div>
);

export const PrintAlignDialog = ({ isOpen, offset, orientation, flipEdge, onPrint, onSave, onClose }) => {
  const [draft, setDraft] = useState(offset);

  useEffect(() => {
    if (isOpen) setDraft(offset);
  }, [isOpen]);

  return (
    <Modal
      title="Align front and back"
      open={isOpen}
      onCancel={onClose}
      wrapClassName="no-print"
      footer={[
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button key="save" type="primary" onClick={() => onSave(draft)}>
          Save
        </Button>,
      ]}>
      <div className="print-align">
        <p>
          Some printers put the back a little off. Print the test sheet on both sides, flipped on the {flipEdge} edge,
          and hold the back up to a light. Then enter the numbers on the scale where the black lines cross it.
        </p>
        <Button onClick={onPrint}>Print test sheet</Button>
        <div className="print-align-values">
          <svg viewBox="-14 -14 28 28" role="img" aria-label="The black lines on the scale at the numbers you entered">
            <AlignScale />
            <AlignCross x={draft.x} y={draft.y} />
          </svg>
          <div>
            <OffsetField label="Horizontal" value={draft.x} onChange={(x) => setDraft({ ...draft, x })} />
            <OffsetField label="Vertical" value={draft.y} onChange={(y) => setDraft({ ...draft, y })} />
          </div>
        </div>
        <p className="print-help">
          This is saved in this browser for {orientation} sheets. The test sheet is always printed without the
          correction, so you can repeat it at any time.
        </p>
      </div>
    </Modal>
  );
};
