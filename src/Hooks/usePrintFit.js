import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { MIN_CARD_SCALE, cardsFitPage, findFittingScale, measurePages } from "../Helpers/printLayout.helpers";

const EMPTY_FIT = { overflowingPages: [], fittingScale: null };

export const usePrintFit = ({
  containerRef,
  pages,
  scale,
  padding,
  rowGap,
  columnGap,
  layoutKey,
  isAutoScale,
  onAutoScale,
}) => {
  const [fit, setFit] = useState(EMPTY_FIT);
  const autoFittedKey = useRef(null);

  const update = useCallback(() => {
    if (!containerRef.current) return;

    const measured = measurePages(containerRef.current, { scale, padding });
    if (!measured.some((page) => page.cards.some((card) => card.width > 0))) return;

    const gaps = { rowGap, columnGap };
    const overflowingPages = measured.flatMap((page, index) =>
      cardsFitPage({ ...page, ...gaps, scale }) ? [] : [index + 1],
    );
    const fittingScale = findFittingScale(measured, gaps);

    if (isAutoScale && (autoFittedKey.current !== layoutKey || overflowingPages.length > 0)) {
      autoFittedKey.current = layoutKey;
      onAutoScale(fittingScale ?? MIN_CARD_SCALE);
    }

    setFit((previous) =>
      previous.fittingScale === fittingScale && previous.overflowingPages.join() === overflowingPages.join()
        ? previous
        : { overflowingPages, fittingScale },
    );
  }, [containerRef, scale, padding, rowGap, columnGap, layoutKey, isAutoScale, onAutoScale]);

  useLayoutEffect(update, [update, pages]);

  useEffect(() => {
    if (!containerRef.current || typeof ResizeObserver === "undefined") return undefined;

    const observer = new ResizeObserver(update);
    containerRef.current.querySelectorAll(".print-page > * > *").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [containerRef, update, pages]);

  return fit;
};
