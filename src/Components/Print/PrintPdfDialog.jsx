import { useState } from "react";
import { Button, Modal, Progress } from "antd";
import { PDF_DPI_OPTIONS, PDF_PAGE_OPTIONS, getLowestDpi, toPdfName } from "../../Helpers/printPdf.helpers";
import { SelectField } from "./PrintFields";

const describePages = (count) => `${count} ${count === 1 ? "page" : "pages"}. The page size is saved in the file.`;

const PdfProgress = ({ done, total }) => (
  <div role="status">
    <Progress percent={total ? Math.round((done / total) * 100) : 0} showInfo={false} />
    <p className="print-help">{total ? `${done} of ${total} card sides drawn` : "Starting"}</p>
  </div>
);

export const PrintPdfDialog = ({
  isOpen,
  defaultName,
  pages,
  job,
  updateJob,
  state,
  canShare,
  onCreate,
  onSave,
  onShare,
  onClose,
}) => {
  const [name, setName] = useState(defaultName);
  const isWorking = state.status === "working";
  const isReady = state.status === "ready";
  const fileName = toPdfName(name);
  const lowestDpi = getLowestDpi(pages, job.pdfDpi);

  const footer = [
    <Button key="cancel" onClick={onClose}>
      {isReady ? "Close" : "Cancel"}
    </Button>,
  ];
  if (isReady) {
    footer.push(
      <Button key="save" type={canShare ? "default" : "primary"} onClick={() => onSave(state.blob, fileName)}>
        Download
      </Button>,
    );
    if (canShare) {
      footer.push(
        <Button key="share" type="primary" onClick={() => onShare(state.blob, fileName)}>
          Share
        </Button>,
      );
    }
  } else {
    footer.push(
      <Button key="create" type="primary" loading={isWorking} disabled={isWorking} onClick={() => onCreate(fileName)}>
        {canShare ? "Create PDF" : "Download"}
      </Button>,
    );
  }

  return (
    <Modal
      title="Download PDF"
      open={isOpen}
      onCancel={onClose}
      maskClosable={!isWorking}
      wrapClassName="no-print"
      footer={footer}>
      {isWorking && <PdfProgress done={state.done} total={state.total} />}
      {isReady && <p className="print-pdf-text">Your PDF is ready.</p>}
      {!isWorking && !isReady && (
        <div className="print-pdf-fields">
          <p className="print-pdf-text">{describePages(pages.length)}</p>
          <label className="print-field">
            <span>File name</span>
            <input type="text" value={name} maxLength={120} onChange={(event) => setName(event.target.value)} />
          </label>
          <SelectField
            label="Quality"
            value={job.pdfDpi}
            options={PDF_DPI_OPTIONS}
            onChange={(value) => updateJob({ pdfDpi: Number(value) })}
          />
          {lowestDpi < job.pdfDpi && (
            <p className="print-help">
              Your largest cards are saved at {lowestDpi} dpi, because browsers limit the size of an image.
            </p>
          )}
          <SelectField
            label="Pages"
            value={job.pdfPages}
            options={PDF_PAGE_OPTIONS}
            onChange={(pdfPages) => updateJob({ pdfPages })}
          />
          {state.status === "failed" && (
            <p className="print-help print-help-warning" role="alert">
              The PDF could not be made. Try a lower quality or fewer cards.
            </p>
          )}
        </div>
      )}
    </Modal>
  );
};
