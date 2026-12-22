import { describe, it, expect } from "vitest";
import {
  buildCardsFromUnits,
  describeUnattachedLeaders,
  getImportAttachments,
  getUnattachedLeaderNames,
  parseGwAppText,
} from "../gwAppImport.helpers";
import { buildGwAppListText } from "../gwAppExport.helpers";
import { BARK_AT_THE_MOON, LIST_BUILDER_LEADS, SORORITAS_LEADING } from "./armyListParser.fixtures";

const datasheet = (name, overrides = {}) => ({ id: name, name, nameEn: name, source: "40k-11e", ...overrides });
const leader = (name, target, overrides = {}) =>
  datasheet(name, { keywords: ["Character"], attachesTo: [{ type: "leader", target }], ...overrides });

const withCards = (text, cards) =>
  parseGwAppText(text)
    .units.filter((unit) => cards[unit.originalName])
    .map((unit) => ({ ...unit, matchedCard: cards[unit.originalName] }));

describe("parseGwAppText", () => {
  it("keeps the id a unit's leaders refer to", () => {
    const { units } = parseGwAppText(BARK_AT_THE_MOON);
    const terminators = units.find((unit) => unit.originalName === "Wolf Guard Terminators");
    const logan = units.find((unit) => unit.originalName === "Logan Grimnar");
    expect(terminators.leaders).toEqual([{ id: logan.id, name: "Logan Grimnar" }]);
  });
});

describe("getImportAttachments", () => {
  const cards = {
    "Logan Grimnar": leader("Logan Grimnar", "Wolf Guard Terminators"),
    "Arjac Rockfist": leader("Arjac Rockfist", "Wolf Guard Terminators"),
    "Ragnar Blackmane": leader("Ragnar Blackmane", "Blood Claws"),
    "Wolf Guard Terminators": datasheet("Wolf Guard Terminators"),
    "Wolf Guard Headtakers": datasheet("Wolf Guard Headtakers"),
  };
  const units = withCards(BARK_AT_THE_MOON, cards);
  const names = units.map((unit) => unit.originalName);
  const attachments = getImportAttachments(
    units,
    units.map((unit) => unit.matchedCard),
  );
  const squadOf = (name) => attachments[names.indexOf(name)];

  it("attaches each leader to the squad of its own block", () => {
    expect(squadOf("Logan Grimnar")).toBe(names.indexOf("Wolf Guard Terminators"));
    expect(squadOf("Arjac Rockfist")).toBe(names.lastIndexOf("Wolf Guard Terminators"));
    expect(squadOf("Logan Grimnar")).not.toBe(squadOf("Arjac Rockfist"));
  });

  it("leaves out an attachment the datasheet does not allow", () => {
    expect(squadOf("Ragnar Blackmane")).toBeNull();
  });

  it("gives a squad no attachment of its own", () => {
    expect(squadOf("Wolf Guard Terminators")).toBeNull();
    expect(squadOf("Wolf Guard Headtakers")).toBeNull();
  });

  it("skips a leader whose unit was left out of the import", () => {
    const withoutLogan = units.filter((unit) => unit.originalName !== "Logan Grimnar");
    const result = getImportAttachments(
      withoutLogan,
      withoutLogan.map((unit) => unit.matchedCard),
    );
    expect(result.filter((entry) => entry != null)).toHaveLength(1);
  });

  it("honours a leader that only joins the squad in another detachment", () => {
    const scoped = {
      ...cards,
      "Logan Grimnar": leader("Logan Grimnar", "Wolf Guard Terminators", {
        attachesTo: [{ type: "leader", target: "Wolf Guard Terminators", requiresDetachment: "Champions of Fenris" }],
      }),
    };
    const scopedUnits = withCards(BARK_AT_THE_MOON, scoped);
    const matched = scopedUnits.map((unit) => unit.matchedCard);
    expect(getImportAttachments(scopedUnits, matched, { detachments: ["Saga of the Beastslayer"] })[0]).toBeNull();
    expect(getImportAttachments(scopedUnits, matched, { detachments: ["Champions of Fenris"] })[0]).not.toBeNull();
  });
});

describe("buildCardsFromUnits", () => {
  it("attaches the leader card to the squad card it leads in an app export", () => {
    const units = withCards(BARK_AT_THE_MOON, {
      "Logan Grimnar": leader("Logan Grimnar", "Wolf Guard Terminators"),
      "Wolf Guard Terminators": datasheet("Wolf Guard Terminators"),
    });
    const cards = buildCardsFromUnits(units);
    const logan = cards.find((card) => card.name === "Logan Grimnar");
    const squads = cards.filter((card) => card.name === "Wolf Guard Terminators");
    expect(logan.attachedTo).toBe(squads[0].uuid);
    expect(squads.every((card) => card.attachedTo === undefined)).toBe(true);
  });

  it('attaches the character of a WTC "Leading:" line', () => {
    const parsed = parseGwAppText(SORORITAS_LEADING);
    const led = parsed.units.find((unit) => unit.leaders.length > 0);
    const character = parsed.units.find((unit) => unit.id === led.leaders[0].id);
    const units = withCards(SORORITAS_LEADING, {
      [character.originalName]: leader(character.originalName, led.originalName),
      [led.originalName]: datasheet(led.originalName),
    });
    const cards = buildCardsFromUnits(units);
    const squad = cards.find((card) => card.name === led.originalName);
    expect(cards.find((card) => card.name === character.originalName).attachedTo).toBe(squad.uuid);
  });

  it('attaches the character above a list builder "Leads:" line', () => {
    const units = withCards(LIST_BUILDER_LEADS, {
      "Khârn the Betrayer": leader("Khârn the Betrayer", "Khorne Berzerkers"),
      "Executioner Lord": leader("Executioner Lord", "Khorne Berzerkers"),
      "Khorne Berzerkers": datasheet("Khorne Berzerkers"),
    });
    const cards = buildCardsFromUnits(units);
    const squads = cards.filter((card) => card.name === "Khorne Berzerkers");
    expect(cards.find((card) => card.name === "Khârn the Betrayer").attachedTo).toBe(squads[0].uuid);
    expect(cards.find((card) => card.name === "Executioner Lord").attachedTo).toBe(squads[1].uuid);
  });

  it("restores the attachments of a list this app exported", () => {
    const captain = leader("Captain", "Intercessor Squad", { unitSize: { models: 1, cost: 80 } });
    const apothecary = datasheet("Apothecary", {
      keywords: ["Character"],
      attachesTo: [{ type: "support", target: "Intercessor Squad" }],
      unitSize: { models: 1, cost: 50 },
    });
    const squad = datasheet("Intercessor Squad", { keywords: ["Battleline"], unitSize: { models: 5, cost: 80 } });
    const text = buildGwAppListText(
      { name: "Round trip", dataSource: "40k-11e" },
      [
        { ...captain, uuid: "c", attachedTo: "s" },
        { ...apothecary, uuid: "a", attachedTo: "s" },
        { ...squad, uuid: "s" },
      ],
      { factionName: "Space Marines" },
    );
    const cards = buildCardsFromUnits(
      withCards(text, { Captain: captain, Apothecary: apothecary, "Intercessor Squad": squad }),
    );
    const [importedCaptain, importedApothecary, importedSquad] = cards;
    expect(importedCaptain.attachedTo).toBe(importedSquad.uuid);
    expect(importedApothecary.attachedTo).toBe(importedSquad.uuid);
    expect(importedSquad.unitSize.models).toBe(5);
  });
});

describe("getUnattachedLeaderNames", () => {
  const names = (cards) => {
    const units = withCards(BARK_AT_THE_MOON, cards);
    return getUnattachedLeaderNames(
      units,
      units.map((unit) => unit.matchedCard),
    );
  };
  const squads = {
    "Wolf Guard Terminators": datasheet("Wolf Guard Terminators"),
    "Wolf Guard Headtakers": datasheet("Wolf Guard Headtakers"),
  };

  it("names a leader the export attached and the datasheet does not allow", () => {
    expect(
      names({
        ...squads,
        "Logan Grimnar": leader("Logan Grimnar", "Wolf Guard Terminators"),
        "Ragnar Blackmane": leader("Ragnar Blackmane", "Blood Claws"),
      }),
    ).toEqual(["Ragnar Blackmane"]);
  });

  it("names nobody when every stated attachment was restored", () => {
    expect(names({ ...squads, "Logan Grimnar": leader("Logan Grimnar", "Wolf Guard Terminators") })).toEqual([]);
  });

  it("names nobody for datasheets that carry no attachment data", () => {
    expect(names({ ...squads, "Logan Grimnar": datasheet("Logan Grimnar", { keywords: ["Character"] }) })).toEqual([]);
  });

  it("does not name a character the export left on its own", () => {
    expect(names({ ...squads, "Wolf Guard Battle Leader": leader("Wolf Guard Battle Leader", "Blood Claws") })).toEqual(
      [],
    );
  });
});

describe("describeUnattachedLeaders", () => {
  it("lists the units by name", () => {
    expect(describeUnattachedLeaders(["Ragnar Blackmane", "Arjac Rockfist"])).toContain(
      "Ragnar Blackmane, Arjac Rockfist",
    );
  });

  it("is empty when there is nobody to name", () => {
    expect(describeUnattachedLeaders([])).toBe("");
    expect(describeUnattachedLeaders(undefined)).toBe("");
  });
});
