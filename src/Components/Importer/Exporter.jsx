import { Download, Copy, FileJson, Gamepad2, X } from "lucide-react";
import { Button } from "antd";
import { message } from "../Toast/message";
import { Tooltip } from "../Tooltip/Tooltip";
import React, { useState, useEffect, useCallback } from "react";
import * as ReactDOM from "react-dom";
import { useCardStorage } from "../../Hooks/useCardStorage";
import { useCardLanguage, useSettingsStorage } from "../../Hooks/useSettingsStorage";
import { v4 as uuidv4 } from "uuid";
import { buildGwAppListText } from "../../Helpers/gwAppExport.helpers";
import { getListFactionId } from "../../Helpers/listRoster.helpers";
import { useDataSourceStorage } from "../../Hooks/useDataSourceStorage";
import { useUmami } from "../../Hooks/useUmami";
import "./ImportExport.css";

const modalRoot = document.getElementById("modal-root");

// Helper to get all cards from a category including sub-categories
const getAllCategoryCards = (category, allCategories) => {
  const mainCards = category?.cards || [];
  if (category?.type !== "list") {
    const subCategories = allCategories.filter((cat) => cat.parentId === category?.uuid);
    const subCategoryCards = subCategories.flatMap((sub) => sub.cards || []);
    return [...mainCards, ...subCategoryCards];
  }
  return mainCards;
};

export const Exporter = () => {
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [activeTab, setActiveTab] = useState("json");
  const { activeCategory, cardStorage } = useCardStorage();
  const { settings } = useSettingsStorage();
  const language = useCardLanguage();
  const { dataSource } = useDataSourceStorage();
  const { trackEvent } = useUmami();

  // Preview state
  const [jsonPreview, setJsonPreview] = useState("");
  const [gwAppPreview, setGwAppPreview] = useState("");

  const handleClose = () => {
    setIsModalVisible(false);
    setActiveTab("json");
  };

  // Generate JSON export string
  const generateJsonExport = useCallback(() => {
    if (!activeCategory) return "";

    // Get sub-categories for this category
    const subCategories = cardStorage.categories.filter((cat) => cat.parentId === activeCategory?.uuid);

    // Export parent category with only its direct cards
    const exportCategory = {
      ...activeCategory,
      closed: false,
      uuid: uuidv4(),
      cards: activeCategory?.cards?.map((card) => {
        return { ...card, uuid: uuidv4() };
      }),
    };
    // Remove parentId from export (will be set on import)
    delete exportCategory.parentId;

    // Export sub-categories with their own cards
    const exportSubCategories = subCategories.map((sub) => {
      const exportedSub = {
        ...sub,
        closed: false,
        uuid: uuidv4(),
        cards: sub.cards?.map((card) => {
          return { ...card, uuid: uuidv4() };
        }),
      };
      // Remove parentId - will be regenerated on import
      delete exportedSub.parentId;
      return exportedSub;
    });

    const exportData = {
      category: exportCategory,
      subCategories: exportSubCategories.length > 0 ? exportSubCategories : undefined,
      createdAt: new Date().toISOString(),
      version: import.meta.env.VITE_VERSION,
      website: "https://game-datacards.eu",
    };

    return JSON.stringify(exportData, null, 2);
  }, [activeCategory, cardStorage.categories]);

  const handleDownloadJson = () => {
    if (!jsonPreview) return;

    const url = window.URL.createObjectURL(new Blob([jsonPreview], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `${activeCategory.name}-${new Date().toISOString()}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    trackEvent("export-json", { method: "download" });
    message.success("JSON file downloaded");
  };

  const handleCopyJson = () => {
    if (!jsonPreview) return;
    navigator.clipboard.writeText(jsonPreview);
    trackEvent("export-json", { method: "clipboard" });
    message.success("JSON copied to clipboard");
  };

  // Generate GW App text export string
  const generateGwAppText = useCallback(() => {
    if (!activeCategory) return "";

    const allCards = getAllCategoryCards(activeCategory, cardStorage.categories);
    const factionId = getListFactionId({ ...activeCategory, cards: allCards });
    const factionName = dataSource?.data?.find((faction) => faction.id === factionId)?.name;
    return buildGwAppListText(activeCategory, allCards, { language, factionName });
  }, [activeCategory, cardStorage.categories, language, dataSource]);

  const handleCopyGwApp = () => {
    if (!gwAppPreview) return;
    navigator.clipboard.writeText(gwAppPreview);
    trackEvent("export-gw-list");
    message.success("List copied to clipboard");
  };

  // Check if GW 40k App export should be disabled
  const isGwAppDisabled =
    (settings.selectedDataSource !== "40k-10e" && settings.selectedDataSource !== "40k-11e") ||
    activeCategory?.type !== "list";

  // Generate previews when modal opens or category changes
  useEffect(() => {
    if (isModalVisible && activeCategory) {
      setJsonPreview(generateJsonExport());
    }
  }, [isModalVisible, activeCategory, generateJsonExport]);

  useEffect(() => {
    if (isModalVisible && activeTab === "gwapp" && !isGwAppDisabled) {
      setGwAppPreview(generateGwAppText());
    }
  }, [isModalVisible, activeTab, isGwAppDisabled, generateGwAppText]);

  return (
    <>
      {isModalVisible &&
        ReactDOM.createPortal(
          <div className="import-export-modal-overlay" onClick={handleClose}>
            <div className="import-export-modal" onClick={(e) => e.stopPropagation()}>
              <div className="import-export-modal-header">
                <span className="import-export-modal-title">
                  <Download size={18} />
                  Export
                </span>
                <button className="import-export-modal-close" onClick={handleClose}>
                  <X size={18} />
                </button>
              </div>
              <div className="import-export-modal-body">
                {/* Sidebar */}
                <nav className="import-export-sidebar">
                  <div
                    className={`import-export-nav-item ${activeTab === "json" ? "active" : ""}`}
                    onClick={() => setActiveTab("json")}>
                    <FileJson size={16} className="import-export-nav-icon" />
                    <span>GDC JSON</span>
                  </div>
                  <Tooltip content={isGwAppDisabled ? "Only available for 40k lists" : ""} placement="right">
                    <div
                      className={`import-export-nav-item ${activeTab === "gwapp" ? "active" : ""} ${
                        isGwAppDisabled ? "disabled" : ""
                      }`}
                      onClick={() => !isGwAppDisabled && setActiveTab("gwapp")}>
                      <Gamepad2 size={16} className="import-export-nav-icon" />
                      <span>GW 40k App</span>
                    </div>
                  </Tooltip>
                </nav>

                {/* Content */}
                <div className="import-export-content">
                  {activeTab === "json" && (
                    <>
                      <p className="import-export-description">
                        Export your current selected category to the GameDatacards JSON format. This can only be used to
                        import it into GameDatacards itself.
                      </p>
                      <textarea className="export-preview" value={jsonPreview || "No cards to export"} readOnly />
                      <div className="export-actions">
                        <button className="ie-btn" onClick={handleCopyJson} disabled={!jsonPreview}>
                          <Copy size={14} /> Copy to Clipboard
                        </button>
                        <button className="ie-btn-primary" onClick={handleDownloadJson} disabled={!jsonPreview}>
                          <Download size={14} /> Download JSON
                        </button>
                      </div>
                    </>
                  )}
                  {activeTab === "gwapp" && (
                    <>
                      <p className="import-export-description">
                        Export your list in GW Warhammer 40k app format, including battle size, detachments and the
                        wargear that costs points. Free wargear choices are not included.
                      </p>
                      <textarea className="export-preview" value={gwAppPreview || "No cards to export"} readOnly />
                      <div className="export-actions">
                        <button className="ie-btn-primary" onClick={handleCopyGwApp} disabled={!gwAppPreview}>
                          <Copy size={14} /> Copy to Clipboard
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
              <div className="import-export-modal-footer">
                <button className="ie-btn" onClick={handleClose}>
                  Close
                </button>
              </div>
            </div>
          </div>,
          modalRoot,
        )}
      <Tooltip
        content={activeCategory ? "Export data as JSON or text" : "Select a category first"}
        placement="bottom-start">
        <Button
          type="text"
          icon={<Download size={16} />}
          disabled={!activeCategory}
          onClick={() => {
            setIsModalVisible(true);
          }}
        />
      </Tooltip>
    </>
  );
};
