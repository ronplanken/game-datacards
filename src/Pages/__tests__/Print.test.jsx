import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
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
    fireEvent.click(screen.getByRole("button", { name: "None" }));
    expect(sheets(container)).toEqual([]);
    expect(screen.getByText("No cards selected. Add a card to see a sheet.")).toBeTruthy();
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
    fireEvent.click(screen.getByRole("checkbox"));
    expect(document.querySelectorAll(".print-ruler")).toHaveLength(1);
    fireEvent.click(screen.getByText("Open print dialog"));
    expect(window.print).toHaveBeenCalledTimes(1);
  });
});
