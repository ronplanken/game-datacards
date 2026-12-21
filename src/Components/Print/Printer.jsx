import { forwardRef } from "react";

export const Printer = forwardRef(({ children, style }, ref) => {
  return (
    <div
      ref={ref}
      style={{
        ...style,
      }}
      className="printer">
      {children}
    </div>
  );
});

Printer.displayName = "Printer";
