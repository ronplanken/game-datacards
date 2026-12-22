import React from "react";
import { Printer } from "lucide-react";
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
      We rebuilt the print page so you can see your sheets before you print them. You choose which cards to print and
      how many copies you want on the left, and the sheets in the middle update as you change the settings.
    </p>

    <figure className="wnw-screenshot">
      <img src={screenshot} alt="The print page with the card list, a preview of the sheet and the settings" />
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

    <p className="wnw-feature-description">
      These four sizes are a starting point. You can also enter your own card size in millimeters, which helps if you
      use a different sleeve, and choose from nine paper sizes or fill in the size of your own paper. If your cards have
      a back, you can print on both sides of the paper, or print the front and back on one side and fold the card after
      you cut it out.
    </p>
    <p className="wnw-feature-description">
      You can also download your cards as a PDF, which is useful if you print them somewhere else or send them to a
      print shop. The PDF has the same sheets as the preview, or one card on each page if you prefer that.
    </p>
    <p className="wnw-feature-description">
      To open the print page, select a category or list and click the printer icon above your card list.
    </p>
  </div>
);

export default StepPrintPage;
