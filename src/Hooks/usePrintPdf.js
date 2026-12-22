import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { captureSlotCard } from "../Helpers/printCapture.helpers";
import { createPrintPdf } from "../Helpers/printPdf.helpers";

const IDLE = { status: "idle" };

export const usePrintPdf = (stageRef) => {
  const [state, setState] = useState(IDLE);
  const controller = useRef(null);

  const cancel = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
    setState(IDLE);
  }, []);

  useEffect(() => () => controller.current?.abort(), []);

  const create = async ({ pages, dpi, title }) => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    const { signal } = current;
    flushSync(() => setState({ status: "working", done: 0, total: 0 }));

    try {
      const blob = await createPrintPdf({
        pages,
        dpi,
        title,
        signal,
        drawCard: (image, pixelScale) => captureSlotCard(stageRef.current, image, pixelScale),
        onProgress: (progress) => !signal.aborted && setState({ status: "working", ...progress }),
      });
      if (signal.aborted) return null;
      setState({ status: "ready", blob });
      return blob;
    } catch (error) {
      if (signal.aborted) return null;
      console.error(error);
      setState({ status: "failed" });
      return null;
    }
  };

  return { state, create, cancel };
};
