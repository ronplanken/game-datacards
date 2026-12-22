import { Button, Checkbox, Modal } from "antd";
import { describePaper } from "./printLabels";

export const PrintCheckDialog = ({ isOpen, plan, paper, showRuler, onToggleRuler, onClose, onPrint }) => (
  <Modal
    title="Check these in the print dialog"
    open={isOpen}
    onCancel={onClose}
    wrapClassName="no-print"
    footer={[
      <Button key="cancel" onClick={onClose}>
        Cancel
      </Button>,
      <Button key="print" type="primary" onClick={onPrint}>
        Open print dialog
      </Button>,
    ]}>
    <p>The sheet size and margins are already set. Your browser does not let a website set the rest.</p>
    <dl className="print-checks">
      <dt>Paper</dt>
      <dd>
        {describePaper(paper)}, {plan.orientation}
      </dd>
      <dt>Scale</dt>
      <dd>100%, no fit to page</dd>
      <dt>Two sides</dt>
      <dd>{plan.flipEdge ? `On, flip on the ${plan.flipEdge} edge` : "Off"}</dd>
      <dt>Background graphics</dt>
      <dd>On, if your browser shows it</dd>
    </dl>
    <Checkbox checked={showRuler} onChange={(event) => onToggleRuler(event.target.checked)}>
      Add a 100 mm ruler to the first sheet to check the scale
    </Checkbox>
  </Modal>
);
