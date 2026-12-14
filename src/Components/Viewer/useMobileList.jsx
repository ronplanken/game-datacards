import React, { useEffect, useMemo, useRef } from "react";
import { v4 as uuidv4 } from "uuid";
import { useSettingsStorage } from "../../Hooks/useSettingsStorage";
import { useCardStorage } from "../../Hooks/useCardStorage";
import { migrateListsToCategories } from "../../Helpers/listMigration.helpers";
import { getCategoryPointsTotal } from "../../Helpers/listPoints.helpers";
import { getArmyContext, repriceListCards } from "../../Helpers/listRoster.helpers";
import { stripBrowseTags } from "../../Helpers/browseList.helpers";

const MobileListContext = React.createContext(undefined);

export function useMobileList() {
  const context = React.useContext(MobileListContext);
  if (context === undefined) {
    throw new Error("`useMobileList` must be used with an `MobileListProvider`");
  }
  return context;
}

export const MobileListProvider = (props) => {
  const { settings } = useSettingsStorage();
  const dataSource = settings.selectedDataSource || "basic";
  const { cardStorage, importCategory, updateCategory, removeCategory, renameCategory, markCategoryPending } =
    useCardStorage();

  const migrationDone = useRef(false);

  // One-time migration from old localStorage("lists") format
  useEffect(() => {
    if (migrationDone.current) return;
    if (localStorage.getItem("lists_migrated")) {
      migrationDone.current = true;
      return;
    }

    const oldData = localStorage.getItem("lists");
    if (oldData) {
      try {
        const parsed = JSON.parse(oldData);
        const categories = migrateListsToCategories(parsed);
        categories.forEach((cat) => importCategory(cat));
      } catch {
        // Malformed data — skip migration
      }
    }

    localStorage.setItem("lists_migrated", "true");
    localStorage.removeItem("lists");
    migrationDone.current = true;
  }, []);

  // Derive lists from cardStorage (categories with type "list" for current datasource)
  // Falls back to first card's source if dataSource is missing on the category
  const lists = useMemo(() => {
    if (!cardStorage?.categories) return [];
    return cardStorage.categories.filter(
      (cat) => cat.type === "list" && (cat.dataSource || cat.cards?.[0]?.source) === dataSource,
    );
  }, [cardStorage?.categories, dataSource]);

  // Create default list if none exist for current datasource
  const defaultCreated = useRef({});
  useEffect(() => {
    if (!migrationDone.current) return;
    if (lists.length === 0 && !defaultCreated.current[dataSource]) {
      defaultCreated.current[dataSource] = true;
      importCategory({
        uuid: uuidv4(),
        name: "Default",
        type: "list",
        dataSource,
        cards: [],
      });
    }
  }, [lists.length, dataSource, importCategory]);

  // Selected list index per datasource
  const [selectedListPerDS, setSelectedListPerDS] = React.useState(() => {
    try {
      const stored = localStorage.getItem("selectedListPerDS");
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  // Persist selected list index to localStorage
  useEffect(() => {
    if (Object.keys(selectedListPerDS).length > 0) {
      localStorage.setItem("selectedListPerDS", JSON.stringify(selectedListPerDS));
    } else {
      localStorage.removeItem("selectedListPerDS");
    }
  }, [selectedListPerDS]);

  // Selected cloud category UUID (for browsing desktop categories on mobile)
  const [selectedCloudCategoryId, setSelectedCloudCategoryId] = React.useState(() => {
    try {
      const stored = localStorage.getItem("selectedCloudCategoryId");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  // Persist selected cloud category to localStorage
  useEffect(() => {
    if (selectedCloudCategoryId) {
      localStorage.setItem("selectedCloudCategoryId", JSON.stringify(selectedCloudCategoryId));
    } else {
      localStorage.removeItem("selectedCloudCategoryId");
    }
  }, [selectedCloudCategoryId]);

  const selectedList = selectedListPerDS[dataSource] ?? 0;

  const setSelectedList = (index) => {
    setSelectedCloudCategoryId(null);
    setSelectedListPerDS((prev) => ({
      ...prev,
      [dataSource]: index,
    }));
  };

  const selectCloudCategory = (categoryUuid) => {
    setSelectedCloudCategoryId(categoryUuid);
  };

  const clearCloudCategory = () => {
    setSelectedCloudCategoryId(null);
  };

  const addDatacard = (datacard, points, enhancement, isWarlord, options = {}) => {
    if (!datacard) return;
    const category = lists[selectedList];
    if (!category) return;

    const updatedCards = [
      ...category.cards,
      {
        ...stripBrowseTags(datacard),
        unitSize: points,
        selectedEnhancement: enhancement,
        isWarlord,
        ...(options.attachedTo ? { attachedTo: options.attachedTo } : {}),
        uuid: uuidv4(),
        isCustom: true,
      },
    ];
    updateCategory({ ...category, cards: updatedCards }, category.uuid);
    markCategoryPending(category.uuid);
  };

  const removeDatacard = (uuid) => {
    if (!uuid) return;
    const category = lists[selectedList];
    if (!category) return;

    const updatedCards = category.cards.filter((val) => val.uuid !== uuid);
    updateCategory({ ...category, cards: updatedCards }, category.uuid);
    markCategoryPending(category.uuid);
  };

  /**
   * Update a list card's configuration. `options.attachedTo` (when the key is
   * present) also sets the leader/support attachment.
   *
   * Every field is written in a single updateCategory call on purpose:
   * updateCategory replaces the whole category object, so chaining two of these
   * mutators from one handler would make the second overwrite the first with a
   * pre-update snapshot, silently dropping the first edit.
   */
  const updateDatacard = (uuid, unitSize, enhancement, isWarlord, options = {}) => {
    if (!uuid) return;
    const category = lists[selectedList];
    if (!category) return;
    const updatedCards = category.cards.map((card) => {
      if (card.uuid !== uuid) return card;
      const next = { ...card, unitSize, selectedEnhancement: enhancement, isWarlord };
      if ("attachedTo" in options) next.attachedTo = options.attachedTo || undefined;
      if ("selectedWargear" in options) next.selectedWargear = options.selectedWargear || [];
      return next;
    });
    updateCategory({ ...category, cards: updatedCards }, category.uuid);
    markCategoryPending(category.uuid);
  };

  const updateCardData = (uuid, updatedCard) => {
    if (!uuid) return;
    // Search all categories (lists, cloud categories, etc.) for the card
    const category = cardStorage.categories.find((cat) => cat.cards?.some((c) => c.uuid === uuid));
    if (!category) return;
    const updatedCards = category.cards.map((card) =>
      card.uuid !== uuid ? card : { ...updatedCard, uuid: card.uuid },
    );
    updateCategory({ ...category, cards: updatedCards }, category.uuid);
    markCategoryPending(category.uuid);
  };

  // Army-wide roster settings for the current list (stored on the category):
  // 11e armies hold several detachments at once, bought with the battle size's
  // Detachment Points budget.
  //
  // Changing them can change what the units cost — 11e prices some datasheets
  // differently per detachment — so every card is re-resolved against the new
  // army context in the same write. The changed rows are returned so the caller
  // can tell the user why the points moved.
  //
  // `options.faction` is the faction the list belongs to; it seeds the army's
  // faction keywords and is recorded on the list when it does not have one yet
  // (older lists were created before the faction was tracked).
  const setListDetachments = (detachments, options = {}) => {
    const category = lists[selectedList];
    if (!category) return [];

    const next = { ...category, detachments: detachments?.length ? detachments : undefined };
    if (!next.factionId && options.faction?.id) next.factionId = options.faction.id;

    const { cards, changes } = repriceListCards(category.cards, getArmyContext(next, options.faction));
    updateCategory({ ...next, cards }, category.uuid);
    markCategoryPending(category.uuid);
    return changes;
  };

  const setListBattleSize = (battleSize) => {
    const category = lists[selectedList];
    if (!category) return;
    updateCategory({ ...category, battleSize: battleSize || undefined }, category.uuid);
    markCategoryPending(category.uuid);
  };

  // `options.factionId` records the faction the list is built for, so its
  // detachments (and faction-scoped prices) are available before the first unit
  // is added.
  const createList = (name, options = {}) => {
    const listName = name?.trim() || "New List";
    importCategory({
      uuid: uuidv4(),
      name: listName,
      type: "list",
      dataSource,
      factionId: options.factionId || undefined,
      cards: [],
    });
    // Select the newly created list (it will be appended at the end)
    setSelectedListPerDS((prev) => ({
      ...prev,
      [dataSource]: lists.length,
    }));
  };

  // `options` records the army the import read out of the list it came from:
  // the faction it is built for, and for 11th edition the battle size and the
  // detachments it bought with that battle size's Detachment Points.
  const createListWithCards = (name, cards, options = {}) => {
    const listName = name?.trim() || "New List";
    const uuids = cards.map(() => uuidv4());
    importCategory({
      uuid: uuidv4(),
      name: listName,
      type: "list",
      dataSource,
      factionId: options.factionId || undefined,
      battleSize: options.battleSize || undefined,
      detachments: options.detachments?.length ? options.detachments : undefined,
      cards: cards.map((cardData, index) => ({
        ...cardData.card,
        unitSize: cardData.points,
        selectedEnhancement: cardData.enhancement,
        isWarlord: cardData.isWarlord,
        ...(uuids[cardData.attachedToIndex] ? { attachedTo: uuids[cardData.attachedToIndex] } : {}),
        uuid: uuids[index],
        isCustom: true,
      })),
    });
    // Select the newly created list
    setSelectedListPerDS((prev) => ({
      ...prev,
      [dataSource]: lists.length,
    }));
  };

  const renameList = (index, newName) => {
    if (index < 0 || !newName?.trim()) return;
    const category = lists[index];
    if (!category) return;
    renameCategory(category.uuid, newName.trim());
  };

  const deleteList = (index) => {
    if (lists.length <= 1) return false;
    if (index < 0 || index >= lists.length) return false;

    const category = lists[index];
    removeCategory(category.uuid);

    // Adjust selected list index if needed
    if (selectedList >= index) {
      setSelectedListPerDS((prev) => ({
        ...prev,
        [dataSource]: Math.max(0, selectedList - 1),
      }));
    }

    return true;
  };

  const getListPoints = (listIndex) => getCategoryPointsTotal(lists[listIndex]?.cards);

  const context = {
    lists,
    selectedList,
    setSelectedList,
    addDatacard,
    removeDatacard,
    updateDatacard,
    updateCardData,
    setListDetachments,
    setListBattleSize,
    createList,
    createListWithCards,
    renameList,
    deleteList,
    getListPoints,
    // Cloud category selection (by UUID for realtime updates)
    selectedCloudCategoryId,
    selectCloudCategory,
    clearCloudCategory,
  };

  return <MobileListContext.Provider value={context}>{props.children}</MobileListContext.Provider>;
};
