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

describe("AppHeader separators", () => {
  const countSeparators = (groups) => {
    const style = document.createElement("style");
    style.textContent = HEADER_CSS;
    document.head.append(style);
    const header = document.createElement("div");
    header.innerHTML = groups
      .map((content) => `<div class="app-header-group">${content}</div>`)
      .join('<span class="app-header-separator"></span>');
    document.body.append(header);
    const visible = [...header.querySelectorAll(".app-header-separator")].filter(
      (separator) => getComputedStyle(separator).display !== "none",
    );
    style.remove();
    header.remove();
    return visible.length;
  };
  const button = "<button></button>";

  it.each([
    [[button, button, button], 2],
    [["", button, button], 1],
    [[button, "", button], 1],
    [["", "", button], 0],
  ])("only separates groups that hold something", (groups, expected) => {
    expect(countSeparators(groups)).toBe(expected);
  });
});
