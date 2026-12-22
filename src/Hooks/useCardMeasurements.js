import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { findSmallestText } from "../Helpers/printCards.helpers";

const isSame = (a, b) =>
  a && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5 && a.smallestText === b.smallestText;

export const useCardMeasurements = (keys) => {
  const elements = useRef(new Map());
  const [measurements, setMeasurements] = useState({});
  const signature = keys.join("|");

  const register = useCallback((key, element) => {
    if (element) {
      elements.current.set(key, element);
    } else {
      elements.current.delete(key);
    }
  }, []);

  useLayoutEffect(() => {
    const measure = () => {
      if (window.matchMedia?.("print").matches) return;
      setMeasurements((previous) => {
        const next = { ...previous };
        elements.current.forEach((element, key) => {
          const { width, height } = element.getBoundingClientRect();
          const measured = { width, height, smallestText: findSmallestText(element) };
          if (!isSame(previous[key], measured)) next[key] = measured;
        });
        return Object.keys(next).every((key) => next[key] === previous[key]) ? previous : next;
      });
    };

    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    elements.current.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [signature]);

  return { measurements, register };
};
