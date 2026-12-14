import { capitalizeSentence } from "./external.helpers";
import { getAttachmentType, groupListForDisplay } from "./listAttachments.helpers";
import { cardHasKeyword } from "./listCategories.helpers";
import { getCardDisplayCost, getCategoryPointsTotal } from "./listPoints.helpers";
import { getBattleSize, getDetachmentDispositionNames, getSpentDetachmentPoints } from "./listRoster.helpers";
import { localize } from "./localization.helpers";

const SECTIONS = [
  { key: "characters", label: "CHARACTERS" },
  { key: "battleline", label: "BATTLELINE" },
  { key: "transports", label: "DEDICATED TRANSPORTS" },
  { key: "other", label: "OTHER DATASHEETS" },
  { key: "allied", label: "ALLIED UNITS" },
];

const FOOTER = "Exported with https://game-datacards.eu";

export const groupUnitsForExport = (cards, factionId) =>
  (cards || []).reduce(
    (sections, card) => {
      if (cardHasKeyword(card, "Character")) {
        sections.characters.push(card);
      } else if (cardHasKeyword(card, "Battleline")) {
        sections.battleline.push(card);
      } else if (cardHasKeyword(card, "Transport") || cardHasKeyword(card, "Dedicated Transport")) {
        sections.transports.push(card);
      } else if (card?.faction_id && card.faction_id !== factionId) {
        sections.allied.push(card);
      } else {
        sections.other.push(card);
      }
      return sections;
    },
    { characters: [], battleline: [], transports: [], other: [], allied: [] },
  );

const listBattleSize = (category, cards) => {
  if (category?.battleSize) return getBattleSize(category.battleSize);
  const source = category?.dataSource || cards?.[0]?.source;
  return source === "40k-11e" ? getBattleSize(undefined) : null;
};

const headerLines = (category, cards, language, factionName) => {
  const lines = [`${category.name} (${getCategoryPointsTotal(cards)} points)`, ""];
  if (factionName) lines.push(factionName);

  const battleSize = listBattleSize(category, cards);
  if (battleSize) lines.push(`${battleSize.label} (${battleSize.points} points)`);

  const detachments = (category.detachments || []).filter((detachment) => localize(detachment?.name, language));
  if (detachments.length > 0) {
    const names = detachments.map((detachment) => localize(detachment.name, language)).join(" and ");
    lines.push(`${names} (${getSpentDetachmentPoints(detachments)} Detachment Points)`);
    const dispositions = [
      ...new Set(detachments.flatMap((detachment) => getDetachmentDispositionNames(detachment, language))),
    ];
    if (dispositions.length > 0) lines.push(`Force Dispositions: ${dispositions.join(", ")}`);
  }

  return lines;
};

const attachedAs = (card, isLeader) => {
  if (!isLeader) return cardHasKeyword(card, "Battleline") ? "Bodyguard (Battleline)" : "Bodyguard";
  const role = getAttachmentType(card) === "support" ? "Support" : "Leader";
  return cardHasKeyword(card, "Character") ? `${role} (Character)` : role;
};

const narrowedWeaponNames = (card, language) => {
  const profiles = [...(card?.rangedWeapons || []), ...(card?.meleeWeapons || [])].flatMap(
    (weapon) => weapon?.profiles || [],
  );
  if (!profiles.some((profile) => profile?.active === false)) return [];
  return profiles
    .filter((profile) => profile?.active !== false)
    .map((profile) => localize(profile?.name, language))
    .filter(Boolean);
};

const loadoutLines = (card, language) => {
  const paid = (card?.selectedWargear || [])
    .map((entry) => ({ name: localize(entry?.name, language), quantity: Math.max(Number(entry?.quantity) || 1, 1) }))
    .filter((entry) => entry.name);
  const taken = new Set(paid.map((entry) => entry.name.toLowerCase()));
  const weapons = narrowedWeaponNames(card, language).filter((name) => {
    if (taken.has(name.toLowerCase())) return false;
    taken.add(name.toLowerCase());
    return true;
  });
  return [...weapons, ...paid.map((entry) => `${entry.quantity}x ${entry.name}`)];
};

const unitLines = (card, cards, language, attachedRole) => {
  const displayCost = getCardDisplayCost(card, cards);
  const cost = Number.isFinite(displayCost) ? displayCost : "?";
  const lines = ["", `${card.name} (${cost} points)`];

  if (attachedRole) lines.push(`  • Attached as: ${attachedRole}`);
  if (card.isWarlord) lines.push("  • Warlord");
  if (card.selectedEnhancement) {
    const name = capitalizeSentence(localize(card.selectedEnhancement?.name, language));
    lines.push(`  • Enhancements: ${name} (+${card.selectedEnhancement?.cost} pts)`);
  }

  const models = Math.max(Number(card?.unitSize?.models) || 1, 1);
  const loadout = loadoutLines(card, language);

  if (models > 1 || loadout.length > 0) lines.push(`  • ${models}x ${card.name}`);
  loadout.forEach((entry) => lines.push(`    • ${entry}`));

  return lines;
};

export const buildGwAppListText = (category, cards, { language = "en", factionName } = {}) => {
  if (!category) return "";
  const list = Array.isArray(cards) ? cards : [];
  const rows = groupListForDisplay(list);
  const blocks = rows.filter((row) => row.attachedLeaders.length > 0);
  const sections = groupUnitsForExport(
    rows.filter((row) => row.attachedLeaders.length === 0).map((row) => row.card),
    category.factionId,
  );
  const lines = headerLines(category, list, language, factionName);

  if (blocks.length > 0) lines.push("", "ATTACHED UNITS");
  blocks.forEach((block, index) => {
    lines.push("", `Attached Unit ${index + 1}`);
    block.attachedLeaders.forEach((leader) =>
      lines.push(...unitLines(leader, list, language, attachedAs(leader, true))),
    );
    lines.push(...unitLines(block.card, list, language, attachedAs(block.card, false)));
  });

  SECTIONS.forEach((section) => {
    const cardsInSection = sections[section.key];
    if (cardsInSection.length === 0) return;
    lines.push("", section.label);
    cardsInSection.forEach((card) => lines.push(...unitLines(card, list, language)));
  });

  lines.push("", FOOTER);
  return lines.join("\n");
};
