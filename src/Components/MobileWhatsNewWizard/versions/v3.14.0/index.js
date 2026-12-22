import { Printer } from "lucide-react";
import { StepPrintPage } from "./StepPrintPage";

export const MOBILE_VERSION_CONFIG = {
  version: "3.14.0",
  releaseName: "New Print Page",
  steps: [
    {
      key: "3.14.0-print-page",
      title: "New Print Page",
      icon: Printer,
      component: StepPrintPage,
      isThankYou: true,
    },
  ],
};

export default MOBILE_VERSION_CONFIG;
