import { Button } from "antd";
import { GROUP_LABELS, describePaper } from "./printLabels";

export const PrintFitNotice = ({ unplaced, paper, onShrink }) => {
  const groups = [...new Set(unplaced.map(({ group }) => group))];
  if (!groups.length) return null;
  const names = groups.map((group) => GROUP_LABELS[group]).join(", ");

  return (
    <div className="print-notice" role="alert">
      <strong>{names}: these cards do not fit on this paper</strong>
      <span>
        {unplaced.length === 1 ? "1 card is" : `${unplaced.length} cards are`} left out. The card size is larger than{" "}
        {describePaper(paper)} minus the page margin.
      </span>
      <Button type="primary" onClick={() => onShrink(groups)}>
        Shrink to fit one per sheet
      </Button>
    </div>
  );
};
