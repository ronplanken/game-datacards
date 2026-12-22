import { useState } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query) => ({
    matches: query.includes("min-width"),
    media: query,
    addListener: (listener) => listener({ matches: query.includes("min-width") }),
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  }),
});

const cardStorage = {
  categories: [
    {
      uuid: "army",
      name: "My army",
      type: "category",
      cards: [
        { uuid: "a", name: "Unit A", source: "40k-10e", cardType: "DataCard" },
        { uuid: "b", name: "Unit B", source: "40k-10e", cardType: "DataCard" },
        { uuid: "c", name: "Unit C", source: "40k-10e", cardType: "DataCard" },
      ],
    },
  ],
};
let initialSettings;
let currentSettings;

vi.mock("../../Hooks/useSettingsStorage", () => ({
  SettingsOverride: ({ children }) => children,
  useSettingsStorage: () => {
    const [settings, updateSettings] = useState(initialSettings);
    currentSettings = settings;
    return { settings, updateSettings };
  },
}));
vi.mock("../../Hooks/useCardStorage", () => ({ useCardStorage: () => ({ cardStorage }) }));
vi.mock("../../Hooks/useDataSourceStorage", () => ({ useDataSourceStorage: () => ({ dataSource: { data: [] } }) }));
vi.mock("../../Hooks/useUmami", () => {
  const trackEvent = vi.fn();
  return { useUmami: () => ({ trackEvent }) };
});
vi.mock("../../Components/AppHeader", () => ({ AppHeader: () => null }));
vi.mock("../../Components/Custom/CustomCardDisplay", () => ({ resolveCardType: () => ({ baseType: null }) }));
vi.mock("../../Components/Print/CardRenderer", () => ({
  CardRenderer: ({ card, printSide }) => (
    <span>
      {card.name} {printSide}
    </span>
  ),
}));

const createPrintPdf = vi.fn();
vi.mock("../../Helpers/printPdf.helpers", async (importOriginal) => ({
  ...(await importOriginal()),
  createPrintPdf: (options) => createPrintPdf(options),
}));
const files = { canShare: false, downloadFile: vi.fn(), shareFile: vi.fn() };
vi.mock("../../Helpers/files.helpers", () => ({
  canShareFiles: () => files.canShare,
  downloadFile: (...args) => files.downloadFile(...args),
  shareFile: (...args) => files.shareFile(...args),
}));

import { Print } from "../Print";

const renderPrint = (settings = {}, path = "/print/0") => {
  initialSettings = settings;
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<p>Editor</p>} />
        <Route path="/print/:CategoryId" element={<Print />} />
      </Routes>
    </MemoryRouter>,
  );
};

const pageRule = (container) => container.querySelector("style").textContent;
const sheets = (container) => [...container.querySelectorAll(".print-sheet")].map((sheet) => sheet.textContent);

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 1077, height: 714 });
  window.print = vi.fn();
});

afterEach(() => vi.restoreAllMocks());

describe("Print", () => {
  it("shows two official size cards on each A4 sheet", () => {
    const { container } = renderPrint();
    expect(pageRule(container)).toBe("@page { size: 210mm 297mm; margin: 0; }");
    expect(screen.getByText("2 sheets of A4, portrait")).toBeTruthy();
    expect(sheets(container)).toEqual(["Unit A frontUnit B front", "Unit C front"]);
  });

  it("opens a category by its uuid and goes back for an unknown one", () => {
    renderPrint({}, "/print/army");
    expect(screen.getByRole("heading", { name: "My army" })).toBeTruthy();
    renderPrint({}, "/print/unknown");
    expect(screen.getByText("Editor")).toBeTruthy();
  });

  it("changes the number of copies", () => {
    const { container } = renderPrint();
    fireEvent.click(screen.getByLabelText("One copy more of Unit A"));
    fireEvent.click(screen.getByLabelText("One copy less of Unit B"));
    expect(sheets(container)).toEqual(["Unit A frontUnit A front", "Unit C front"]);
    fireEvent.click(screen.getByLabelText("Print Unit A"));
    fireEvent.click(screen.getByLabelText("Print Unit C"));
    expect(sheets(container)).toEqual([]);
    expect(screen.getByText("No cards selected. Add a card to see a sheet.")).toBeTruthy();
  });

  it("turns all cards on and off and keeps the copies that were set", () => {
    const { container } = renderPrint();
    fireEvent.click(screen.getByLabelText("One copy more of Unit A"));
    fireEvent.click(screen.getByLabelText("Print Unit B"));
    fireEvent.click(screen.getByRole("checkbox", { name: "All cards" }));
    expect(sheets(container)).toEqual(["Unit A frontUnit A front", "Unit B frontUnit C front"]);
    fireEvent.click(screen.getByRole("checkbox", { name: "Print all Units" }));
    expect(sheets(container)).toEqual([]);
  });

  it("goes through the sheets by arrow, thumbnail and card", () => {
    const { container } = renderPrint();
    const activeSheet = () => container.querySelector(".print-sheet-active").textContent;
    expect(screen.getByLabelText("Previous sheet").disabled).toBe(true);
    fireEvent.click(screen.getByLabelText("Next sheet"));
    expect(activeSheet()).toBe("Unit C front");
    expect(screen.getByLabelText("Next sheet").disabled).toBe(true);
    expect(screen.getByLabelText("Show sheet 2 of 2").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByLabelText("Show sheet 1 of 2"));
    expect(activeSheet()).toBe("Unit A frontUnit B front");
    fireEvent.click(screen.getByRole("button", { name: "Unit C" }));
    expect(activeSheet()).toBe("Unit C front");
    expect(screen.getByRole("button", { name: "Unit C" }).closest("li").className).toContain("selected");
  });

  it("only draws the thumbnails that are in view", () => {
    const { container } = renderPrint({ printJob: { sizes: { unit: { type: "fit", perSheet: 1 } } } });
    const more = screen.getByLabelText("One copy more of Unit A");
    Array.from({ length: 19 }).forEach(() => fireEvent.click(more));
    expect(screen.getByText("22 sheets of A4, landscape")).toBeTruthy();
    expect(container.querySelectorAll(".print-thumb").length).toBeLessThan(10);
  });

  it("leaves the page with Cancel", () => {
    renderPrint();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Editor")).toBeTruthy();
  });

  it("saves a scale, a number per sheet and a position", () => {
    renderPrint();
    fireEvent.change(screen.getByLabelText("Units"), { target: { value: "scale" } });
    fireEvent.change(screen.getByLabelText("Units scale (%)"), { target: { value: "40" } });
    expect(currentSettings.printJob.sizes.unit).toEqual({ type: "scale", percent: 40 });
    fireEvent.change(screen.getByLabelText("Units"), { target: { value: "perSheet" } });
    fireEvent.change(screen.getByLabelText("Units per sheet"), { target: { value: "8" } });
    expect(currentSettings.printJob.sizes.unit).toMatchObject({ type: "fit", perSheet: 8 });
    fireEvent.change(screen.getByLabelText("Vertical"), { target: { value: "top" } });
    fireEvent.change(screen.getByLabelText("Row space (mm)"), { target: { value: "0" } });
    expect(currentSettings.printJob).toMatchObject({ alignY: "top", rowGap: 0, columnGap: 4 });
  });

  it("saves the chosen preset", () => {
    const { container } = renderPrint();
    fireEvent.click(screen.getByText("Card sleeves"));
    expect(sheets(container)).toHaveLength(1);
    expect(currentSettings.printJob.sizes.unit).toEqual({ type: "fixed", width: 63, height: 88 });
  });

  it("takes over the settings of the previous print page", () => {
    renderPrint({ printSettings: { pageSize: "A5", pageOrientation: "landscape", cardScaling: 50 } });
    expect(screen.getByText("2 sheets of A5, landscape")).toBeTruthy();
  });

  it("adds a back behind every front", () => {
    const { container } = renderPrint();
    fireEvent.click(screen.getByText("Two-sided"));
    expect(sheets(container)).toEqual([
      "Unit A frontUnit B front",
      "Unit A backUnit B back",
      "Unit C front",
      "Unit C back",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Back only" }));
    expect(sheets(container)).toEqual(["Unit A backUnit B back", "Unit C back"]);
  });

  it("offers to shrink cards that do not fit", () => {
    const { container } = renderPrint({ printJob: { paper: "A6" } });
    expect(within(screen.getByRole("alert")).getByText(/3 cards are left out/)).toBeTruthy();
    fireEvent.click(screen.getByText("Shrink to fit one per sheet"));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(sheets(container)).toHaveLength(3);
  });

  it("asks to check the print dialog before printing", () => {
    renderPrint({ printJob: { sides: "duplex" } });
    fireEvent.click(screen.getByRole("button", { name: "Print" }));
    expect(window.print).not.toHaveBeenCalled();
    expect(screen.getByText("On, flip on the long edge")).toBeTruthy();
    expect(screen.getByText("Margins").nextSibling.textContent).toBe("None");
    fireEvent.click(screen.getByLabelText(/100 mm ruler/));
    expect(document.querySelectorAll(".print-ruler")).toHaveLength(1);
    fireEvent.click(screen.getByText("Open print dialog"));
    expect(window.print).toHaveBeenCalledTimes(1);
  });

  describe("alignment", () => {
    const align = () => fireEvent.click(screen.getByRole("button", { name: "Align front and back" }));

    it("is only offered for two-sided printing", () => {
      renderPrint({ printJob: { sides: "fold" } });
      expect(screen.queryByRole("button", { name: "Align front and back" })).toBeNull();
    });

    it("prints a test sheet without the cards and goes back to the cards", () => {
      const { container } = renderPrint({ printJob: { sides: "duplex" } });
      expect(container.querySelector(".print-align-sheets")).toBeNull();
      align();
      fireEvent.click(screen.getByRole("button", { name: "Print test sheet" }));
      expect(window.print).toHaveBeenCalledTimes(1);
      expect(container.querySelectorAll(".print-page-test .print-align-sheet")).toHaveLength(2);
      fireEvent(window, new Event("afterprint"));
      expect(container.querySelector(".print-page-test")).toBeNull();
    });

    it("saves the correction for this orientation", () => {
      renderPrint({ printJob: { sides: "duplex", backOffsets: { landscape: { x: 3, y: 0 } } } });
      align();
      fireEvent.click(screen.getByLabelText("Horizontal, higher"));
      fireEvent.click(screen.getByLabelText("Horizontal, higher"));
      fireEvent.click(screen.getByLabelText("Vertical, lower"));
      expect(currentSettings.printJob.backOffsets.portrait).toBeUndefined();
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
      expect(currentSettings.printJob.backOffsets).toEqual({ landscape: { x: 3, y: 0 }, portrait: { x: 1, y: -0.5 } });
      expect(screen.getByText("Backs are moved 1.0 mm horizontally and -0.5 mm vertically.")).toBeTruthy();
    });
  });

  describe("PDF", () => {
    const blob = new Blob(["pdf"]);
    const openDialog = () => fireEvent.click(screen.getByRole("button", { name: "Download PDF" }));

    beforeEach(() => {
      files.canShare = false;
      files.downloadFile.mockReset();
      files.shareFile.mockReset();
      createPrintPdf.mockReset().mockResolvedValue(blob);
    });

    it("downloads the sheets under the chosen name", async () => {
      renderPrint();
      openDialog();
      expect(screen.getByText(/^2 pages\./)).toBeTruthy();
      fireEvent.change(screen.getByLabelText("File name"), { target: { value: "Club night" } });
      fireEvent.change(screen.getByLabelText("Quality"), { target: { value: "600" } });
      fireEvent.click(screen.getByRole("button", { name: "Download" }));
      await waitFor(() => expect(files.downloadFile).toHaveBeenCalledWith(blob, "Club night.pdf"));
      expect(createPrintPdf.mock.calls[0][0]).toMatchObject({ dpi: 600, title: "My army" });
      expect(currentSettings.printJob.pdfDpi).toBe(600);
    });

    it("counts one page per card", () => {
      renderPrint({ printJob: { sides: "duplex" } });
      openDialog();
      fireEvent.change(screen.getByLabelText("Pages"), { target: { value: "cards" } });
      expect(screen.getByText(/^6 pages\./)).toBeTruthy();
    });

    it("shows progress and does not download after Cancel", async () => {
      let finish;
      createPrintPdf.mockImplementation(({ onProgress }) => {
        onProgress({ done: 1, total: 3 });
        return new Promise((resolve) => (finish = resolve));
      });
      const { container } = renderPrint();
      openDialog();
      fireEvent.click(screen.getByRole("button", { name: "Download" }));
      expect(screen.getByText("1 of 3 card sides drawn")).toBeTruthy();
      expect(container.querySelector(".print-stage-capturing")).toBeTruthy();
      fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
      expect(createPrintPdf.mock.calls[0][0].signal.aborted).toBe(true);
      await act(async () => finish(blob));
      expect(files.downloadFile).not.toHaveBeenCalled();
      expect(container.querySelector(".print-stage-capturing")).toBeNull();
    });

    it("says when the PDF could not be made", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      createPrintPdf.mockRejectedValue(new Error("out of memory"));
      renderPrint();
      openDialog();
      fireEvent.click(screen.getByRole("button", { name: "Download" }));
      expect(await screen.findByText(/could not be made/)).toBeTruthy();
      expect(files.downloadFile).not.toHaveBeenCalled();
    });

    it("offers to share the file on a phone", async () => {
      files.canShare = true;
      renderPrint();
      openDialog();
      fireEvent.click(screen.getByRole("button", { name: "Create PDF" }));
      fireEvent.click(await screen.findByRole("button", { name: "Share" }));
      expect(files.shareFile).toHaveBeenCalledWith(blob, "my-army.pdf");
      expect(files.downloadFile).not.toHaveBeenCalled();
    });
  });
});
