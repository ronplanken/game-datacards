import { useState } from "react";
import { ChevronDown } from "lucide-react";

export const PrintSection = ({ title, summary, collapsible, children }) => {
  const [isOpen, setIsOpen] = useState(false);

  if (!collapsible) {
    return (
      <section className="print-section">
        <h2 className="print-section-title">{title}</h2>
        {children}
      </section>
    );
  }

  return (
    <section className="print-section print-section-collapsible">
      <h2 className="print-section-heading">
        <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          <span className="print-section-title">{title}</span>
          <span className="print-section-summary">{summary}</span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </h2>
      {isOpen && <div className="print-section-body">{children}</div>}
    </section>
  );
};
