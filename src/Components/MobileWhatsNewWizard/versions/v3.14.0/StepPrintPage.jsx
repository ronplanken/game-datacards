import React from "react";
import { Eye, FlipHorizontal2, Printer, Ruler } from "lucide-react";
import { PresetSketch } from "../../../Print/PresetSketch";
import screenshot from "../../../../Images/whatsnew/print-page-mobile.png";

const PRESETS = [
  { key: "official", label: "Official size", detail: "190 x 126 mm" },
  { key: "fourPerSheet", label: "Four per sheet", detail: "Saves paper" },
  { key: "sleeves", label: "Card sleeves", detail: "63 x 88 mm" },
  { key: "fullPage", label: "Full page", detail: "One large card" },
];

export const StepPrintPage = () => (
  <div className="mwnw-features">
    <header className="mwnw-features-header">
      <div className="mwnw-features-icon">
        <Printer size={28} />
      </div>
      <h2 className="mwnw-features-title">A new print page</h2>
      <p className="mwnw-features-subtitle">
        You can print your lists straight from your phone. Pick a card size and we lay out your cards on the page for
        you.
      </p>
    </header>

    <div className="mwnw-presets">
      {PRESETS.map(({ key, label, detail }) => (
        <div className="mwnw-preset" key={key}>
          <PresetSketch preset={key} className="mwnw-preset-sheet" />
          <strong>{label}</strong>
          <span>{detail}</span>
        </div>
      ))}
    </div>

    <figure className="mwnw-screenshot">
      <img src={screenshot} alt="The print page on a phone with a preview of the sheet" />
      <figcaption>Check your sheets, then tap Print</figcaption>
    </figure>

    <div className="mwnw-features-list">
      <div className="mwnw-feature-item">
        <div className="mwnw-feature-item-icon">
          <Eye size={20} />
        </div>
        <div className="mwnw-feature-item-content">
          <span className="mwnw-feature-item-title">See it before you print</span>
          <span className="mwnw-feature-item-desc">
            You can look through every sheet first. Choose which cards to include and how many copies you need
          </span>
        </div>
      </div>
      <div className="mwnw-feature-item">
        <div className="mwnw-feature-item-icon">
          <Ruler size={20} />
        </div>
        <div className="mwnw-feature-item-content">
          <span className="mwnw-feature-item-title">Real sizes</span>
          <span className="mwnw-feature-item-desc">
            Set card sizes in millimeters. Pick one of nine paper sizes or enter your own
          </span>
        </div>
      </div>
      <div className="mwnw-feature-item">
        <div className="mwnw-feature-item-icon">
          <FlipHorizontal2 size={20} />
        </div>
        <div className="mwnw-feature-item-content">
          <span className="mwnw-feature-item-title">Front and back</span>
          <span className="mwnw-feature-item-desc">
            Print on both sides of the paper, or print front and back on one side and fold the card. Cutting marks show
            you where to cut
          </span>
        </div>
      </div>
      <div className="mwnw-feature-item">
        <div className="mwnw-feature-item-icon">
          <Printer size={20} />
        </div>
        <div className="mwnw-feature-item-content">
          <span className="mwnw-feature-item-title">Where to find it</span>
          <span className="mwnw-feature-item-desc">
            Open Lists, tap the menu next to the list name and choose Print List
          </span>
        </div>
      </div>
    </div>
  </div>
);

export default StepPrintPage;
