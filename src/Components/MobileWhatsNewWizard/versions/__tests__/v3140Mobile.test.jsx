import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { StepPrintPage } from "../v3.14.0/StepPrintPage";
import { MOBILE_VERSION_CONFIG } from "../v3.14.0";
import { getLatestMobileWizardVersion, getMobileUnseenVersions, mergeMobileVersionSteps } from "../index";

describe("Mobile WhatsNewWizard v3.14.0", () => {
  it("has one closing step", () => {
    expect(MOBILE_VERSION_CONFIG.version).toBe("3.14.0");
    expect(MOBILE_VERSION_CONFIG.steps.map((step) => step.key)).toEqual(["3.14.0-print-page"]);
    expect(MOBILE_VERSION_CONFIG.steps[0].isThankYou).toBe(true);
  });

  it("is shown to a user coming from 3.13.0, also on a later patch version", () => {
    ["3.14.0", "3.14.2"].forEach((version) => {
      const merged = mergeMobileVersionSteps(getMobileUnseenVersions("3.13.0", version));
      expect(merged.map((step) => step.key)).toEqual(["3.14.0-print-page"]);
    });
  });

  it("is the latest mobile version", () => {
    expect(getLatestMobileWizardVersion()).toBe("3.14.0");
  });

  it("is not shown before 3.14.0", () => {
    expect(getMobileUnseenVersions("3.13.0", "3.13.22")).toEqual([]);
  });

  it("shows the screenshot and where to find the page", () => {
    render(<StepPrintPage />);
    expect(screen.getByRole("img").getAttribute("src")).toMatch(/print-page-mobile/);
    expect(screen.getByText(/choose Print List/)).toBeTruthy();
  });

  it("mentions the PDF download", () => {
    render(<StepPrintPage />);
    expect(screen.getByText(/download your cards as a PDF/)).toBeTruthy();
  });

  it("draws a sheet for every preset", () => {
    const { container } = render(<StepPrintPage />);
    const cards = [...container.querySelectorAll(".mwnw-preset-sheet")].map((svg) => svg.querySelectorAll("g").length);
    expect(cards).toEqual([2, 4, 9, 1]);
  });

  it("uses its own wizard classes", () => {
    const { container } = render(<StepPrintPage />);
    expect(container.querySelector(".mwnw-features")).toBeTruthy();
    expect(container.querySelector(".wnw-feature-header")).toBeNull();
  });
});
