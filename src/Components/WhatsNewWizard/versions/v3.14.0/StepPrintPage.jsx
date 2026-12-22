import React from "react";
import { Eye, FlipHorizontal2, Printer, Ruler } from "lucide-react";
import { PresetSketch } from "../../../Print/PresetSketch";
import screenshot from "../../../../Images/whatsnew/print-page-desktop.png";

const PRESETS = [
  { key: "official", label: "Official size", detail: "190 x 126 mm" },
  { key: "fourPerSheet", label: "Four per sheet", detail: "Saves paper" },
  { key: "sleeves", label: "Card sleeves", detail: "63 x 88 mm" },
  { key: "fullPage", label: "Full page", detail: "One large card" },
];

export const StepPrintPage = () => (
  <div className="wnw-step-subscription">
    <div className="wnw-feature-header">
      <div className="wnw-feature-icon">
        <Printer size={28} />
      </div>
      <div>
        <h2 className="wnw-feature-title">A new print page</h2>
      </div>
    </div>
    <p className="wnw-feature-description">
      We rebuilt printing from scratch. Pick a card size and we lay out your cards on the page for you.
    </p>

    <figure className="wnw-screenshot">
      <img src={screenshot} alt="The print page with the card list, a preview of the sheet and the settings" />
      <figcaption>Cards on the left, your sheets in the middle, settings on the right</figcaption>
    </figure>

    <h3 className="wnw-presets-title">Start from a ready-made size</h3>
    <div className="wnw-presets">
      {PRESETS.map(({ key, label, detail }) => (
        <div className="wnw-preset" key={key}>
          <PresetSketch preset={key} className="wnw-preset-sheet" />
          <strong>{label}</strong>
          <span>{detail}</span>
        </div>
      ))}
    </div>

    <div className="wnw-feature-highlights">
      <div className="wnw-highlight-item">
        <div className="wnw-highlight-dot" />
        <div>
          <strong>
            <Eye size={14} style={{ verticalAlign: -2, marginRight: 6 }} />
            See it before you print
          </strong>
          <p>You can look through every sheet first. Choose which cards to include and how many copies you need.</p>
        </div>
      </div>
      <div className="wnw-highlight-item">
        <div className="wnw-highlight-dot" />
        <div>
          <strong>
            <Ruler size={14} style={{ verticalAlign: -2, marginRight: 6 }} />
            Real sizes
          </strong>
          <p>Set card sizes in millimeters. Pick one of nine paper sizes or enter your own.</p>
        </div>
      </div>
      <div className="wnw-highlight-item">
        <div className="wnw-highlight-dot" />
        <div>
          <strong>
            <FlipHorizontal2 size={14} style={{ verticalAlign: -2, marginRight: 6 }} />
            Front and back
          </strong>
          <p>
            Print on both sides of the paper, or print front and back on one side and fold the card. Cutting marks show
            you where to cut.
          </p>
        </div>
      </div>
      <div className="wnw-highlight-item">
        <div className="wnw-highlight-dot" />
        <div>
          <strong>
            <Printer size={14} style={{ verticalAlign: -2, marginRight: 6 }} />
            Where to find it
          </strong>
          <p>Select a category or list and click the printer icon above your card list.</p>
        </div>
      </div>
    </div>
  </div>
);

export default StepPrintPage;
