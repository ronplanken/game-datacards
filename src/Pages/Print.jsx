import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button, Grid } from "antd";
import { Navigate, useNavigate, useParams } from "react-router-dom";

import "../App.css";
import "../Components/Print/PrintPage.css";

import { AppHeader } from "../Components/AppHeader";
import { resolveCardType } from "../Components/Custom/CustomCardDisplay";
import { AlignmentSheets } from "../Components/Print/AlignmentSheets";
import { CardMeasurer } from "../Components/Print/CardMeasurer";
import { PrintAlignDialog } from "../Components/Print/PrintAlignDialog";
import { PrintCardPicker } from "../Components/Print/PrintCardPicker";
import { PrintCheckDialog } from "../Components/Print/PrintCheckDialog";
import { PrintFitNotice } from "../Components/Print/PrintFitNotice";
import { PrintPdfDialog } from "../Components/Print/PrintPdfDialog";
import { PrintPager } from "../Components/Print/PrintPager";
import { PrintPreview } from "../Components/Print/PrintPreview";
import { PrintSettingsPanel } from "../Components/Print/PrintSettingsPanel";
import { describeSheets } from "../Components/Print/printLabels";
import { canShareFiles, downloadFile, shareFile } from "../Helpers/files.helpers";
import { buildPageRule, getCategoryCards, getPrintSides, hasPrintableBack } from "../Helpers/printCards.helpers";
import { buildPdfPages, getDefaultPdfName } from "../Helpers/printPdf.helpers";
import { fitSize, getBackOffset, getPrintGroup, planPrintJob } from "../Helpers/printSheets.helpers";
import { useCardMeasurements } from "../Hooks/useCardMeasurements";
import { useCardStorage } from "../Hooks/useCardStorage";
import { useDataSourceStorage } from "../Hooks/useDataSourceStorage";
import { usePrintJob } from "../Hooks/usePrintJob";
import { usePrintPdf } from "../Hooks/usePrintPdf";
import { SettingsOverride, useSettingsStorage } from "../Hooks/useSettingsStorage";
import { useUmami } from "../Hooks/useUmami";

const PHONE_WIDTH = 768;
const PHONE_SETTINGS = { showCardsAsDoubleSided: false };

const isDrawn = (size) => size?.width > 0 && size?.height > 0;

const PrintPage = ({ category, cards }) => {
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const { settings } = useSettingsStorage();
  const { dataSource } = useDataSourceStorage();
  const { job, updateJob } = usePrintJob();
  const { trackEvent } = useUmami();

  const [copyChanges, setCopyChanges] = useState({});
  const [active, setActive] = useState({ sheet: 0, side: "front" });
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [showRuler, setShowRuler] = useState(false);
  const [isPdfOpen, setIsPdfOpen] = useState(false);
  const [isAlignOpen, setIsAlignOpen] = useState(false);
  const [isTestSheet, setIsTestSheet] = useState(false);
  const sheetsRef = useRef(null);
  const pdf = usePrintPdf(sheetsRef);
  const [canShare] = useState(canShareFiles);

  const entries = useMemo(
    () =>
      cards.map((card, index) => ({
        key: `${card.uuid || card.id || "card"}-${index}`,
        card,
        group: getPrintGroup({ cardType: resolveCardType(card, dataSource?.schema).baseType || card.cardType }),
        hasBack: hasPrintableBack(card, settings.showCardsAsDoubleSided),
      })),
    [cards, dataSource?.schema, settings.showCardsAsDoubleSided],
  );
  const { measurements, register } = useCardMeasurements(entries.map(({ key }) => key));

  const copies = useCallback((key) => copyChanges[key] ?? 1, [copyChanges]);
  const selected = entries.filter(({ key }) => copies(key) > 0);
  const undrawn = selected.filter(({ key }) => measurements[key] && !isDrawn(measurements[key]));

  const items = useMemo(
    () =>
      entries
        .filter(({ key }) => isDrawn(measurements[key]))
        .flatMap(({ key, card, group, hasBack }) => {
          const { smallestText, ...native } = measurements[key];
          return Array.from({ length: copies(key) }, (_, index) => ({
            id: `${key}-${index}`,
            key,
            card,
            group,
            hasBack,
            native,
            smallestText,
          }));
        }),
    [entries, measurements, copies],
  );
  const natives = useMemo(
    () => items.reduce((sizes, { group, native }) => ({ [group]: native, ...sizes }), {}),
    [items],
  );

  const plan = useMemo(() => planPrintJob(items, job), [items, job]);
  const sides = useMemo(() => getPrintSides(plan), [plan]);
  const hasBackSides = sides.some(({ side }) => side === "back");
  const visible = {
    sheet: Math.min(active.sheet, Math.max(0, plan.sheets.length - 1)),
    side: hasBackSides ? active.side : "front",
  };
  const activeSide = sides.some(({ sheet, side }) => sheet === visible.sheet && side === visible.side)
    ? visible
    : { ...visible, side: "front" };

  const keysOnSheet = new Set(plan.sheets[visible.sheet]?.front.map(({ item }) => item.key));

  const showCard = (key) => {
    const sheet = plan.sheets.findIndex(({ front }) => front.some(({ item }) => item.key === key));
    if (sheet >= 0) setActive({ ...activeSide, sheet });
  };

  const changeCopies = (changes) => setCopyChanges((previous) => ({ ...previous, ...changes }));

  useEffect(() => {
    trackEvent("print-open", { cardCount: cards.length });
  }, [cards.length, trackEvent]);

  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate("/"));

  const print = () => {
    flushSync(() => setIsDialogOpen(false));
    trackEvent("print-start", { cardCount: items.length, sheetCount: plan.sheets.length });
    window.print();
  };

  useEffect(() => {
    const stop = () => setIsTestSheet(false);
    window.addEventListener("afterprint", stop);
    return () => window.removeEventListener("afterprint", stop);
  }, []);

  const printTestSheet = () => {
    flushSync(() => setIsTestSheet(true));
    trackEvent("print-align-test");
    window.print();
  };

  const saveOffset = (offset) => {
    updateJob({ backOffsets: { ...job.backOffsets, [plan.orientation]: offset } });
    setIsAlignOpen(false);
  };

  const pdfPages = useMemo(
    () => (isPdfOpen && plan.sheets.length ? buildPdfPages(plan, job) : []),
    [isPdfOpen, plan, job],
  );

  const createPdf = async (fileName) => {
    trackEvent("print-pdf", { cardCount: items.length, pageCount: pdfPages.length, dpi: job.pdfDpi });
    const blob = await pdf.create({ pages: pdfPages, dpi: job.pdfDpi, title: category.name });
    if (!blob || canShare) return;
    downloadFile(blob, fileName);
    closePdf();
  };

  const closePdf = () => {
    pdf.cancel();
    setIsPdfOpen(false);
  };

  const shrink = (groups) =>
    updateJob({ sizes: { ...job.sizes, ...Object.fromEntries(groups.map((group) => [group, fitSize(1)])) } });

  const isNarrow = !screens.lg;
  const hasSheets = plan.sheets.length > 0;

  return (
    <div className={`print-page-root${isTestSheet ? " print-page-test" : ""}`}>
      <style>{buildPageRule(plan)}</style>
      <AppHeader pageTitle="Print" showNav={false} showActions={false} className="no-print" />
      <CardMeasurer entries={entries} register={register} />
      <main className="print-layout">
        <aside className="print-panel print-panel-cards" aria-label="Cards to print">
          <header className="print-panel-header">
            <h1>{category.name}</h1>
            <span aria-live="polite">{hasSheets ? describeSheets(plan, job.paper) : "No sheets"}</span>
          </header>
          <PrintCardPicker
            entries={entries}
            copies={copies}
            keysOnSheet={keysOnSheet}
            collapsible={isNarrow}
            onChange={changeCopies}
            onShow={showCard}
          />
        </aside>

        <section className="print-preview" aria-label="Preview">
          <PrintFitNotice unplaced={plan.unplaced} paper={job.paper} onShrink={shrink} />
          {undrawn.length > 0 && (
            <div className="print-notice" role="status">
              <span>
                These cards cannot be drawn and are left out: {undrawn.map(({ card }) => card.name).join(", ")}
              </span>
            </div>
          )}
          <PrintPreview
            plan={plan}
            sides={sides}
            job={job}
            showRuler={showRuler}
            active={activeSide}
            sheetsRef={sheetsRef}
            isCapturing={pdf.state.status === "working"}>
            {selected.length === 0 && <p className="print-empty">No cards selected. Add a card to see a sheet.</p>}
          </PrintPreview>
          <PrintPager plan={plan} active={activeSide} hasBackSides={hasBackSides} onChange={setActive} />
        </section>

        <aside className="print-panel print-panel-settings" aria-label="Print settings">
          <div className="print-panel-scroll">
            <PrintSettingsPanel
              job={job}
              updateJob={updateJob}
              plan={plan}
              natives={natives}
              hasBacks={items.some(({ hasBack }) => hasBack)}
              collapsible={isNarrow}
              onAlign={() => setIsAlignOpen(true)}
            />
          </div>
          <div className="print-panel-footer">
            <Button size="large" onClick={goBack}>
              Cancel
            </Button>
            <Button size="large" disabled={!hasSheets} onClick={() => setIsPdfOpen(true)}>
              Download PDF
            </Button>
            <Button size="large" type="primary" disabled={!hasSheets} onClick={() => setIsDialogOpen(true)}>
              Print
            </Button>
          </div>
        </aside>
      </main>
      {isAlignOpen && <AlignmentSheets page={{ width: plan.width, height: plan.height }} />}
      <PrintAlignDialog
        isOpen={isAlignOpen}
        offset={getBackOffset(job, plan.orientation)}
        orientation={plan.orientation}
        flipEdge={plan.flipEdge}
        onPrint={printTestSheet}
        onSave={saveOffset}
        onClose={() => setIsAlignOpen(false)}
      />
      <PrintCheckDialog
        isOpen={isDialogOpen}
        plan={plan}
        paper={job.paper}
        showRuler={showRuler}
        onToggleRuler={setShowRuler}
        onClose={() => setIsDialogOpen(false)}
        onPrint={print}
      />
      <PrintPdfDialog
        isOpen={isPdfOpen}
        defaultName={getDefaultPdfName(category.name)}
        pages={pdfPages}
        job={job}
        updateJob={updateJob}
        state={pdf.state}
        canShare={canShare}
        onCreate={createPdf}
        onSave={downloadFile}
        onShare={shareFile}
        onClose={closePdf}
      />
    </div>
  );
};

export const Print = () => {
  const { CategoryId } = useParams();
  const { cardStorage } = useCardStorage();
  const [isPhone] = useState(() => window.innerWidth < PHONE_WIDTH);

  const categories = cardStorage?.categories;
  const category = categories?.find(({ uuid }) => uuid === CategoryId) ?? categories?.[CategoryId];
  const cards = useMemo(() => getCategoryCards(category, categories), [category, categories]);

  if (!category) {
    return <Navigate to="/" replace />;
  }

  const page = <PrintPage category={category} cards={cards} />;
  return isPhone ? <SettingsOverride override={PHONE_SETTINGS}>{page}</SettingsOverride> : page;
};
