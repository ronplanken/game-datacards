import { useCallback, useMemo } from "react";
import { migratePrintSettings, withPrintDefaults } from "../Helpers/printSheets.helpers";
import { useSettingsStorage } from "./useSettingsStorage";

const readJob = (settings) => withPrintDefaults(settings.printJob || migratePrintSettings(settings.printSettings));

export const usePrintJob = () => {
  const { settings, updateSettings } = useSettingsStorage();
  const job = useMemo(() => readJob(settings), [settings.printJob, settings.printSettings]);

  const updateJob = useCallback(
    (changes) => updateSettings((previous) => ({ ...previous, printJob: { ...readJob(previous), ...changes } })),
    [updateSettings],
  );

  return { job, updateJob };
};
