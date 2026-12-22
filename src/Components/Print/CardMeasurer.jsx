import { memo } from "react";
import { CardRenderer } from "./CardRenderer";

export const CardMeasurer = memo(({ entries, register }) => (
  <div className="print-measurer" aria-hidden="true">
    {entries.map(({ key, card }) => (
      <div key={key} ref={(element) => register(key, element)} className="print-measurer-card">
        <CardRenderer card={card} cardScaling={100} printSide="front" forcePrintSide />
      </div>
    ))}
  </div>
));

CardMeasurer.displayName = "CardMeasurer";
