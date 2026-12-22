import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query) => ({
    matches: false,
    media: query,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }),
});

const updateSettings = vi.fn();
const cardStorage = {
  categories: [{ uuid: "c1", type: "category", cards: [{ name: "Unit A" }, { name: "Unit B" }] }],
};
let settings;

vi.mock("../../Hooks/useSettingsStorage", () => ({ useSettingsStorage: () => ({ settings, updateSettings }) }));
vi.mock("../../Hooks/useCardStorage", () => ({ useCardStorage: () => ({ cardStorage }) }));
vi.mock("../../Hooks/useUmami", () => {
  const trackEvent = vi.fn();
  return { useUmami: () => ({ trackEvent }) };
});
vi.mock("../../Components/AppHeader", () => ({ AppHeader: () => null }));
vi.mock("../../Components/PrintFaq", () => ({ PrintFaq: () => null }));
vi.mock("../../Components/Print/CardRenderer", () => ({
  CardRenderer: ({ card, cardScaling }) => (
    <div
      data-testid="card"
      data-scale={cardScaling}
      style={{ width: `${(1077 * cardScaling) / 100}px`, height: `${(714 * cardScaling) / 100}px` }}>
      {card.name}
    </div>
  ),
}));

import { Print } from "../Print";

const renderPrint = (printSettings) => {
  settings = { printSettings };
  return render(
    <MemoryRouter initialEntries={["/print/0"]}>
      <Routes>
        <Route path="/print/:CategoryId" element={<Print />} />
      </Routes>
    </MemoryRouter>,
  );
};

const pageRule = (container) => container.querySelector("style").textContent;
const scales = () => screen.getAllByTestId("card").map((card) => card.dataset.scale);

beforeEach(() => {
  updateSettings.mockClear();
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(794);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(1122);
});

afterEach(() => vi.restoreAllMocks());

describe("Print", () => {
  it("passes the chosen page size to the browser", () => {
    const { container } = renderPrint({ pageSize: "A5", pageOrientation: "landscape" });
    expect(pageRule(container)).toBe("@page { size: 210mm 148mm; margin: 0; }");
  });

  it("scales cards to fit when no scale was saved", () => {
    renderPrint({ pageSize: "A4" });
    expect(scales()).toEqual(["73", "73"]);
    expect(screen.queryByText(/will be cut off/)).toBeNull();
    expect(updateSettings).not.toHaveBeenCalled();
  });

  it("keeps a saved scale and warns when cards are cut off", () => {
    renderPrint({ pageSize: "A4", cardScaling: 100 });
    expect(scales()).toEqual(["100", "100"]);
    expect(screen.getByText("Cards on 2 pages do not fit and will be cut off.")).toBeTruthy();
  });

  it("fixes the warning with the fit button", () => {
    renderPrint({ pageSize: "A4", cardScaling: 100 });
    fireEvent.click(screen.getByText("Fit cards to page"));
    expect(scales()).toEqual(["73", "73"]);
    expect(screen.queryByText(/will be cut off/)).toBeNull();
    expect(updateSettings.mock.calls[0][0].printSettings.cardScaling).toBe(73);
  });
});
