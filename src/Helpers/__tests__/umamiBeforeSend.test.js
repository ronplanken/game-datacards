import { describe, it, expect } from "vitest";
import { UMAMI_BEFORE_SEND_SCRIPT, umamiBeforeSend } from "../umamiBeforeSend";

describe("umamiBeforeSend", () => {
  it("passes pageviews and events through untouched", () => {
    const payload = { url: "/" };
    expect(umamiBeforeSend("event", payload)).toBe(payload);
  });

  it("drops opaque cross-origin errors that carry no stack", () => {
    expect(umamiBeforeSend("error", { message: "Script error.", stack: "" })).toBeNull();
    expect(umamiBeforeSend("error", { message: "Script error" })).toBeNull();
  });

  it("drops errors thrown from browser extensions", () => {
    expect(umamiBeforeSend("error", { message: "boom", stack: "e@safari-web-extension://A/c.js:1:2" })).toBeNull();
    expect(umamiBeforeSend("error", { message: "boom", stack: "at chrome-extension://x/a.js:1:1" })).toBeNull();
  });

  it("keeps errors from the app itself", () => {
    const payload = { message: "x is undefined", stack: "f@https://game-datacards.eu/assets/index.js:1:1" };
    expect(umamiBeforeSend("error", payload)).toBe(payload);
  });
});

describe("UMAMI_BEFORE_SEND_SCRIPT", () => {
  it("installs a working window.umamiBeforeSend when run as an inline script", () => {
    const win = {};
    new Function("window", UMAMI_BEFORE_SEND_SCRIPT)(win);
    expect(win.umamiBeforeSend("error", { message: "Script error.", stack: "" })).toBeNull();
    expect(win.umamiBeforeSend("event", { url: "/" })).toEqual({ url: "/" });
  });
});
