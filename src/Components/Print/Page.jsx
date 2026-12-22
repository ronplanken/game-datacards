import { getPageSize } from "../../Helpers/printLayout.helpers";

/**
 * Page component - Represents a single printable page.
 * Handles page size calculations and displays page number in preview.
 */
export const Page = ({ faction, size, customSize, orientation, children, style, pageNumber, totalPages }) => {
  const pageSize = getPageSize(size, customSize, orientation);

  // Build page label for preview
  const pageLabel = pageNumber
    ? totalPages
      ? `Page ${pageNumber} of ${totalPages}`
      : `Page ${pageNumber}`
    : undefined;

  return (
    <div
      style={{
        ...style,
        ...pageSize,
        maxHeight: pageSize.height, // Prevent flex container from expanding beyond page height
      }}
      className={`${faction || "data-basic"} print-page`}
      data-page-number={pageLabel}>
      {children}
    </div>
  );
};
