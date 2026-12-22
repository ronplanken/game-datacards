import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

let settings;

vi.mock("../../Hooks/useSettingsStorage", () => ({
  useSettingsStorage: () => ({ settings, updateSettings: vi.fn() }),
}));
vi.mock("../../Hooks/useCardStorage", () => ({
  useCardStorage: () => ({
    cardStorage: { categories: [{ uuid: "army", name: "My army", cards: [{ uuid: "a", name: "Unit A" }] }] },
  }),
}));
vi.mock("../../Components/AppHeader", () => ({ AppHeader: () => null }));
vi.mock("../../Components/Print/CardRenderer", () => ({
  CardRenderer: ({ backgrounds }) => <span data-testid="card">{backgrounds}</span>,
}));

import { ImageExport } from "../ImageExport";

describe("ImageExport", () => {
  it.each([
    [{}, "standard"],
    [{ printJob: { backgrounds: "greyprint" } }, "greyprint"],
    [{ printSettings: { backgrounds: "light" } }, "light"],
  ])("starts with the colours of the print page for %o", (stored, expected) => {
    settings = stored;
    render(
      <MemoryRouter initialEntries={["/image-export/0"]}>
        <Routes>
          <Route path="/image-export/:CategoryId" element={<ImageExport />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getAllByTestId("card")[0].textContent).toBe(expected);
  });
});
