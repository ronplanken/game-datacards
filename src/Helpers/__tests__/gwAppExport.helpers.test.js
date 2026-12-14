import { describe, it, expect } from "vitest";
import { buildGwAppListText, groupUnitsForExport } from "../gwAppExport.helpers";
import { parseArmyList } from "../armyListParser.helpers";

const unit = (overrides = {}) => ({
  name: "Intercessor Squad",
  keywords: ["Infantry", "Battleline"],
  unitSize: { models: 5, cost: 80 },
  ...overrides,
});

describe("groupUnitsForExport", () => {
  it("sorts cards into the GW app sections", () => {
    const cards = [
      unit({ name: "Captain", keywords: ["Character"] }),
      unit({ name: "Intercessor Squad" }),
      unit({ name: "Impulsor", keywords: ["Dedicated Transport"] }),
      unit({ name: "Ballistus Dreadnought", keywords: ["Vehicle"] }),
      unit({ name: "Callidus Assassin", keywords: ["Vehicle"], faction_id: "AoI" }),
    ];

    const sections = groupUnitsForExport(cards, "SM");

    expect(sections.characters.map((c) => c.name)).toEqual(["Captain"]);
    expect(sections.battleline.map((c) => c.name)).toEqual(["Intercessor Squad"]);
    expect(sections.transports.map((c) => c.name)).toEqual(["Impulsor"]);
    expect(sections.other.map((c) => c.name)).toEqual(["Ballistus Dreadnought"]);
    expect(sections.allied.map((c) => c.name)).toEqual(["Callidus Assassin"]);
  });

  it("reads 11th edition language-keyed keywords", () => {
    const cards = [unit({ name: "Lieutenant", keywords: [{ en: "Character", de: "Charakter" }] })];

    expect(groupUnitsForExport(cards, "SM").characters.map((c) => c.name)).toEqual(["Lieutenant"]);
  });
});

describe("buildGwAppListText", () => {
  const category = {
    name: "Strike Force Argent",
    type: "list",
    factionId: "SM",
    dataSource: "40k-11e",
    battleSize: "strikeForce",
    detachments: [
      { name: { en: "Gladius Task Force" }, detachmentPoints: 2, forceDisposition: { name: { en: "Take and Hold" } } },
    ],
  };
  const options = { factionName: "Space Marines" };
  const build = (cards, overrides = {}) => buildGwAppListText({ ...category, ...overrides }, cards, options);

  const captain = (overrides = {}) =>
    unit({
      name: "Captain",
      uuid: "captain",
      keywords: ["Character"],
      unitSize: { models: 1, cost: 80 },
      attachesTo: [{ type: "leader", target: "Intercessor Squad" }],
      ...overrides,
    });
  const apothecary = (overrides = {}) =>
    unit({
      name: "Apothecary",
      uuid: "apothecary",
      keywords: ["Character"],
      unitSize: { models: 1, cost: 50 },
      attachesTo: [{ type: "support", target: "Intercessor Squad" }],
      ...overrides,
    });
  const squad = (overrides = {}) => unit({ uuid: "squad", ...overrides });

  describe("header", () => {
    it("writes the title, the faction, the battle size and the detachment with its points", () => {
      expect(build([unit()]).split("\n").slice(0, 6)).toEqual([
        "Strike Force Argent (80 points)",
        "",
        "Space Marines",
        "Strike Force (2000 points)",
        "Gladius Task Force (2 Detachment Points)",
        "Force Dispositions: Take and Hold",
      ]);
    });

    it("leaves the faction line out when the faction is unknown", () => {
      const text = buildGwAppListText(category, [unit()]);
      expect(text.split("\n").slice(0, 3)).toEqual([
        "Strike Force Argent (80 points)",
        "",
        "Strike Force (2000 points)",
      ]);
    });

    it("writes several detachments on one line with the points they cost together", () => {
      const text = build([unit()], {
        detachments: [
          {
            name: { en: "Gladius Task Force" },
            detachmentPoints: 2,
            forceDispositions: [{ name: { en: "Take and Hold" } }],
          },
          {
            name: { en: "Ironstorm Spearhead" },
            detachmentPoints: 1,
            forceDispositions: [{ name: { en: "Take and Hold" } }, { name: { en: "Priority Assets" } }],
          },
        ],
      });
      expect(text).toContain("Gladius Task Force and Ironstorm Spearhead (3 Detachment Points)");
      expect(text).toContain("Force Dispositions: Take and Hold, Priority Assets");
    });

    it("leaves out the battle size for a list that has none", () => {
      expect(build([unit()], { dataSource: "40k-10e", battleSize: undefined })).not.toContain("Strike Force (");
    });

    it("defaults an 11th edition list without a stored battle size to Strike Force", () => {
      expect(build([unit()], { battleSize: undefined })).toContain("Strike Force (2000 points)");
    });
  });

  describe("units", () => {
    it("keeps the model count out of the unit name and writes it as a model line", () => {
      const text = build([unit()]);
      expect(text).toContain("\nIntercessor Squad (80 points)\n  • 5x Intercessor Squad");
    });

    it("writes a single model without a model line", () => {
      const text = build([captain()]);
      expect(text).toContain("\nCaptain (80 points)\n\nExported with");
    });

    it("nests paid wargear under the model line with its quantity", () => {
      const text = build([
        unit({
          name: "Redemptor Dreadnought",
          keywords: ["Vehicle"],
          unitSize: { models: 1, cost: 210 },
          selectedWargear: [{ name: { en: "Macro plasma incinerator" }, cost: 10, quantity: 2 }],
        }),
      ]);
      expect(text).toContain(
        "Redemptor Dreadnought (230 points)\n  • 1x Redemptor Dreadnought\n    • 2x Macro plasma incinerator",
      );
    });

    it("writes the active weapons of a card whose loadout was narrowed", () => {
      const text = build([
        unit({
          name: "Redemptor Dreadnought",
          keywords: ["Vehicle"],
          unitSize: { models: 1, cost: 210 },
          rangedWeapons: [
            { profiles: [{ name: { en: "Icarus rocket pod" } }, { name: "Heavy flamer", active: false }] },
          ],
          meleeWeapons: [{ profiles: [{ name: "Redemptor fist", active: true }] }],
        }),
      ]);
      expect(text).toContain("  • 1x Redemptor Dreadnought\n    • Icarus rocket pod\n    • Redemptor fist");
      expect(text).not.toContain("Heavy flamer");
    });

    it("writes no weapons for a card that still has every profile active", () => {
      const text = build([
        captain({ rangedWeapons: [{ profiles: [{ name: "Bolt pistol", active: true }, { name: "Plasma pistol" }] }] }),
      ]);
      expect(text).not.toContain("pistol");
    });

    it("counts enhancements, wargear and the roster surcharge in the unit cost", () => {
      const text = build([
        captain({
          isWarlord: true,
          selectedEnhancement: { name: "artificer armour", cost: 15 },
          selectedWargear: [{ name: "Power fist", cost: 5, quantity: 1 }],
        }),
      ]);
      expect(text).toContain("Captain (100 points)");
      expect(text).toContain("  • Warlord");
      expect(text).toContain("  • Enhancements: Artificer Armour (+15 pts)");
      expect(text).toContain("Strike Force Argent (100 points)");
    });

    it("writes a free unit as 0 points", () => {
      const text = build([unit({ name: "Hypercrypt Legion", unitSize: { models: 1, cost: 0 } })]);
      expect(text).toContain("Hypercrypt Legion (0 points)");
    });
  });

  describe("attached units", () => {
    const cards = [
      captain({ attachedTo: "squad", isWarlord: true }),
      apothecary({ attachedTo: "squad" }),
      squad(),
      captain({ uuid: "loose", name: "Lieutenant" }),
    ];

    it("writes a squad and the units attached to it as one numbered block", () => {
      const text = build(cards);
      expect(text).toContain(
        [
          "ATTACHED UNITS",
          "",
          "Attached Unit 1",
          "",
          "Captain (80 points)",
          "  • Attached as: Leader (Character)",
          "  • Warlord",
          "",
          "Apothecary (50 points)",
          "  • Attached as: Support (Character)",
          "",
          "Intercessor Squad (80 points)",
          "  • Attached as: Bodyguard (Battleline)",
          "  • 5x Intercessor Squad",
          "",
          "CHARACTERS",
          "",
          "Lieutenant (80 points)",
        ].join("\n"),
      );
    });

    it("writes an attached unit once", () => {
      expect(build(cards).match(/^Captain \(/gm)).toHaveLength(1);
      expect(build(cards)).not.toContain("BATTLELINE");
    });

    it("numbers each block", () => {
      const text = build([
        ...cards,
        captain({ uuid: "second", attachedTo: "squad-2" }),
        squad({ uuid: "squad-2", keywords: ["Infantry"] }),
      ]);
      expect(text).toContain("Attached Unit 2\n\nCaptain (80 points)");
      expect(text).toContain("  • Attached as: Bodyguard\n");
    });

    it("writes a unit whose squad is no longer in the list in its own section", () => {
      const text = build([captain({ attachedTo: "gone" })]);
      expect(text).not.toContain("ATTACHED UNITS");
      expect(text).toContain("CHARACTERS\n\nCaptain (80 points)");
    });
  });

  it("returns an empty string without a category", () => {
    expect(buildGwAppListText(null, [unit()])).toBe("");
  });

  describe("read back through the army list parser", () => {
    const cards = [
      captain({ attachedTo: "squad", isWarlord: true, selectedEnhancement: { name: "artificer armour", cost: 15 } }),
      apothecary({ attachedTo: "squad" }),
      squad(),
      unit({ name: "Wulfen with Storm Shields", keywords: ["Infantry"], unitSize: { models: 10, cost: 200 } }),
      unit({
        name: "Redemptor Dreadnought",
        keywords: ["Vehicle"],
        unitSize: { models: 1, cost: 210 },
        selectedWargear: [{ name: { en: "Macro plasma incinerator" }, cost: 10, quantity: 2 }],
      }),
      unit({ name: "Impulsor", keywords: ["Dedicated Transport"], unitSize: { models: 1, cost: 80 } }),
    ];
    const parsed = parseArmyList(build(cards));
    const read = (name) => parsed.units.find((u) => u.name === name);

    it("reads the header", () => {
      expect(parsed).toMatchObject({
        name: "Strike Force Argent",
        faction: "Space Marines",
        subfaction: null,
        detachment: "Gladius Task Force",
        detachmentPoints: 2,
        disposition: "Take and Hold",
        battleSize: "Strike Force",
        points: 735,
      });
    });

    it("reads every unit once, with the points it was written with", () => {
      expect(parsed.units.map((u) => [u.name, u.points])).toEqual([
        ["Captain", 95],
        ["Apothecary", 50],
        ["Intercessor Squad", 80],
        ["Impulsor", 80],
        ["Wulfen with Storm Shields", 200],
        ["Redemptor Dreadnought", 230],
      ]);
    });

    it("reads the model counts and keeps the model line out of the wargear", () => {
      expect(read("Intercessor Squad").models).toBe(5);
      expect(read("Wulfen with Storm Shields").models).toBe(10);
      expect(read("Wulfen with Storm Shields").wargear).toEqual([]);
      expect(read("Redemptor Dreadnought").models).toBe(1);
      expect(read("Redemptor Dreadnought").wargear).toEqual(["Macro plasma incinerator"]);
    });

    it("reads the attached block with its roles and leaders", () => {
      expect(read("Captain").attachment).toEqual({ group: 1, role: "leader" });
      expect(read("Apothecary").attachment).toEqual({ group: 1, role: "support" });
      expect(read("Intercessor Squad").attachment).toEqual({ group: 1, role: "bodyguard" });
      expect(read("Intercessor Squad").leaders.map((l) => l.name)).toEqual(["Captain", "Apothecary"]);
      expect(read("Intercessor Squad").category).toBe("battleline");
    });

    it("reads the warlord and the enhancement with its cost", () => {
      expect(read("Captain").isWarlord).toBe(true);
      expect(read("Captain").enhancement).toBe("Artificer Armour");
      expect(read("Captain").enhancementCost).toBe(15);
    });

    it("reads nothing from the footer", () => {
      expect(parsed.units[parsed.units.length - 1].wargear).toEqual(["Macro plasma incinerator"]);
      expect(parsed.units.some((u) => /exported|datacards/i.test(u.name))).toBe(false);
    });
  });
});
