import React from "react";
import { Printer } from "lucide-react";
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
        You can now print a list from your phone and look through the sheets before you print them.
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
    </figure>

    <p className="mwnw-features-text">
      The four sizes above are a starting point. You can also enter your own card size in millimeters, which helps if
      you use a different sleeve, and choose from nine paper sizes or fill in the size of your own paper. If your cards
      have a back, you can print on both sides of the paper, or print the front and back on one side and fold the card
      after you cut it out.
    </p>
    <p className="mwnw-features-text">
      You can also download your cards as a PDF, which is useful if you print them somewhere else or send them to a
      print shop. The PDF has the same sheets as the preview, or one card on each page if you prefer that.
    </p>
    <p className="mwnw-features-text">
      To print a list, open Lists, tap the menu next to the list name and choose Print List. You can leave out cards or
      print extra copies before you tap Print.
    </p>
  </div>
);

export default StepPrintPage;
