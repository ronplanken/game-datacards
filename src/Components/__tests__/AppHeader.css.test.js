import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const HEADER_CSS = readFileSync(resolve(process.cwd(), "src/Components/AppHeader.css"), "utf8");

const blockFor = (css, selector) => {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) return "";
  return css.slice(start, css.indexOf("}", start));
};

describe("AppHeader nav styles", () => {
  it("keeps the beta badge on the same line as the nav label", () => {
    expect(blockFor(HEADER_CSS, ".app-header-nav-item")).toMatch(/white-space:\s*nowrap/);
  });

  it("takes the beta badge out of the text flow on narrower windows", () => {
    const narrow = HEADER_CSS.slice(HEADER_CSS.indexOf("@media (max-width: 1599px)"));
    expect(HEADER_CSS).toContain("@media (max-width: 1599px)");
    expect(blockFor(narrow, ".app-header-beta-badge")).toMatch(/position:\s*absolute/);
  });
});
