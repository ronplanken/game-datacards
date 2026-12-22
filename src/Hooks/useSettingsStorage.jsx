import { message } from "../Components/Toast/message";
import React from "react";

const SettingsStorageContext = React.createContext(undefined);

const defaultSettings = {
  version: import.meta.env.VITE_VERSION,
  selectedDataSource: undefined,
  // Preferred language for multi-language datasource content (e.g. 40k-11e).
  // Only affects card content; the app UI stays in English. Falls back to "en".
  language: "en",
  theme: "light",
  dataVersion11e: null,
  // Per-datasource selected faction index
  selectedFactionIndex: {
    "40k-10e": 0,
    "40k-11e": 0,
    aos: 0,
  },
  // Tracks whether user has explicitly selected a faction (per datasource)
  hasFactionSelected: {
    "40k-10e": false,
    "40k-11e": false,
    aos: false,
  },
  ignoredSubFactions: [],
  mobile: {
    closedFactions: [],
    gameSystemSelected: false,
  },
  wizardCompleted: "0.0.0",
  lastMajorWizardVersion: "0.0.0",
  serviceMessage: 0,
  // Last app version whose release notes the user has marked read (notification bell)
  lastReadReleaseVersion: "0.0.0",
  printSettings: {
    pageSize: "A4",
    pageOrientation: "portrait",
    cardAlignment: "space-evenly",
    customSize: { height: "15cm", width: "15cm" },
    verticalAlignment: "flex-start",
  },
  showCardsAsDoubleSided: false,
  autoFitEnabled: true,
  zoom: 100,
  useFancyFonts: true,
  showGenericManifestations: false,
  designerBetaAccepted: false,
  datasourceBetaAccepted: false,
  aosStatDisplayMode: "wheel", // "wheel" | "badges"
  // Custom datasources registry - stores metadata for user-imported datasources
  // Full data is stored in localForage with key pattern: custom-{uuid}
  customDatasources: [], // Array of { id, name, displayFormat, sourceType, sourceUrl?, version, lastUpdated }
};

export function useSettingsStorage() {
  const context = React.useContext(SettingsStorageContext);
  if (context === undefined) {
    throw new Error("`useSettingsStorage` must be used with an `SettingsStorageProvider`");
  }
  return context;
}

export function useOptionalSettingsStorage() {
  return React.useContext(SettingsStorageContext);
}

export const SettingsOverride = ({ override, children }) => {
  const context = useSettingsStorage();
  const value = React.useMemo(
    () => ({ ...context, settings: { ...context.settings, ...override } }),
    [context.settings, context.updateSettings, override],
  );
  return <SettingsStorageContext.Provider value={value}>{children}</SettingsStorageContext.Provider>;
};

export function useCardLanguage() {
  const context = useOptionalSettingsStorage();
  const language = context?.settings?.language;
  return typeof language === "string" && language ? language : "en";
}

export const SettingsStorageProviderComponent = (props) => {
  const [localSettings, setLocalSettings] = React.useState(() => {
    try {
      const settings = localStorage.getItem("settings");
      if (settings) {
        const parsedSettings = JSON.parse(settings);
        const merged = { ...defaultSettings, ...parsedSettings };

        // Migrate old selectedFactionIndex (number) to new format (object)
        if (typeof merged.selectedFactionIndex === "number") {
          merged.selectedFactionIndex = {
            "40k-10e": merged.selectedFactionIndex,
            "40k-11e": 0,
            aos: 0,
          };
        }

        return merged;
      }
      return defaultSettings;
    } catch (e) {
      message.error("An error occored while trying to load your settings.");
      return defaultSettings;
    }
  });

  const updateSettings = (newSettingsOrFn) => {
    if (typeof newSettingsOrFn === "function") {
      setLocalSettings((prev) => {
        const next = newSettingsOrFn(prev);
        localStorage.setItem("settings", JSON.stringify(next));
        return next;
      });
    } else {
      setLocalSettings(newSettingsOrFn);
      localStorage.setItem("settings", JSON.stringify(newSettingsOrFn));
    }
  };

  const context = {
    settings: localSettings,
    updateSettings,
  };

  return <SettingsStorageContext.Provider value={context}>{props.children}</SettingsStorageContext.Provider>;
};
