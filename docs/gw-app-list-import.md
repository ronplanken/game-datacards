---
title: GW App List Import
description: How a Warhammer 40,000 app list export is read into a list and written back as text, for both 10th and 11th edition, including the shared parser, the 11e army roster and the attached units it restores
category: features
tags: [import, export, gw-app, 40k-10e, 40k-11e, parser, detachments, battle-size, attached-units]
related:
  - 40k-11e-list-building.md
  - listforge-direct-read-import.md
  - card-data-formats.md
file_locations:
  parser: src/Helpers/armyListParser.helpers.js
  parser_tests: src/Helpers/__tests__/armyListParser.helpers.test.js
  parser_fixtures: src/Helpers/__tests__/armyListParser.fixtures.js
  importer_helpers: src/Helpers/gwAppImport.helpers.js
  exporter_helpers: src/Helpers/gwAppExport.helpers.js
  exporter_tests: src/Helpers/__tests__/gwAppExport.helpers.test.js
  importer_tests: src/Helpers/__tests__/gwAppImport.roster.test.js
  attachment_tests: src/Helpers/__tests__/gwAppImport.attachments.test.js
  mobile_importer: src/Components/Viewer/MobileImporter/MobileGwImporter.jsx
  desktop_tab: src/Components/Importer/tabs/GwAppTab.jsx
  list_overview: src/Components/Viewer/ListCreator/ListOverview.jsx
---

# GW App List Import

## Table of Contents

- [Overview](#overview)
- [Where the import is offered](#where-the-import-is-offered)
- [The parser](#the-parser)
  - [Export shapes it reads](#export-shapes-it-reads)
  - [What it produces](#what-it-produces)
  - [Local additions to the shared parser](#local-additions-to-the-shared-parser)
  - [Keeping it in step with upstream](#keeping-it-in-step-with-upstream)
- [From parsed list to cards](#from-parsed-list-to-cards)
  - [Faction and unit matching](#faction-and-unit-matching)
  - [Size tiers](#size-tiers)
  - [Weapon filtering](#weapon-filtering)
  - [Enhancements](#enhancements)
  - [Attached units](#attached-units)
- [The 11th edition army roster](#the-11th-edition-army-roster)
  - [Battle size](#battle-size)
  - [Detachments](#detachments)
- [Export](#export)

## Overview

A player builds a list in the official Warhammer 40,000 app, copies it as text,
and pastes it into Game Datacards. The import reads that text, matches every unit
to a datasheet in the loaded datasource, and creates a list.

Both 40k editions export from the same app in the same formats, so one parser
serves `40k-10e` and `40k-11e`. What differs is the army around the units: an
11th edition list also carries a battle size, a Detachment Points budget and the
detachments bought with it, all of which the export states and the import
restores.

## Where the import is offered

| Surface | Component | Available for |
|---------|-----------|---------------|
| Mobile — Lists sheet | `ListOverview` → `MobileGwImporter` | `40k-10e`, `40k-11e` |
| Desktop — Import modal | `Importer` → `GwAppTab` | `40k-10e`, `40k-11e` |
| Desktop — Export modal | `Exporter` (GW app text) | `40k-10e`, `40k-11e` |
| Mobile — Lists sheet, copy | `ListOverview` (GW app text) | `40k-10e`, `40k-11e` |

The List Forge import stays 10th edition only: it builds its cards itself, tagged
`40k-10e`, rather than matching them against the loaded datasource.

## The parser

`src/Helpers/armyListParser.helpers.js` exports one function:

```js
parseArmyList(text) -> ArmyList
```

It is a JavaScript port of `src/lib/army-list/parse.ts` and `model-lines.ts` from the
`wargaming-streamer-saas` repository, where the same module is shared with the
40k-ez app. The port keeps the upstream structure, names and comments so a fix
made there can be transplanted here line for line.

### Export shapes it reads

| Shape | Header | Units |
|-------|--------|-------|
| Title format | `<name> (<pts> Points)`, then faction, chapter, detachment, disposition, battle size | Section headers (`CHARACTERS`, `BATTLELINE`, `ATTACHED UNITS`, …), `<name> (<pts> points)`, bullet sub-lines for models and wargear |
| WTC / `+++` | A `+ FACTION KEYWORD:` / `+ DETACHMENT:` / `+ TOTAL ARMY POINTS:` block | Either the same section headers, or units listed straight after the block with a `CharN:` roster slot |
| List builder | The list name, then `Faction:`, `Detachment:`, `Battle Size:`, `Total:` and `Force Disposition:` fields | `EPIC HERO`, `CHARACTER` and role sections (`INFANTRY`, ...), `<name> ×<models> (<pts> pts) · Warlord`, wargear on one `·` line, and a `└ Leads: <unit>` line for the unit a character leads |

The two are routinely stacked — a WTC block pasted on top of an ordinary app
export — so both are read rather than one being chosen.

The parser is deliberately tolerant of what real exports do to these shapes:
comma, dot and four widths of space as a thousands separator; a `*` footnote on a
unit that also has the Battleline keyword; player annotations in brackets or after
a dash; theme-song links in the header; a detachment whose points fall onto the
next line; lost indentation in a unit's bullets.

In a list builder export any upper case line after the `Faction:` field is a
section header, so a role the parser has no name for still keeps its units. A
unit on a `Leads:` line is a unit of its own, led by the unit above it, and that
unit is filed under characters.

### What it produces

```js
{
  name, faction, subfaction,
  detachment, detachmentPoints, disposition, battleSize,
  points,
  units: [{
    id, name, points, models,
    category,       // "characters" | "battleline" | "transports" | "other"
    section,        // the raw section header, e.g. "ALLIED UNITS"
    isWarlord,
    enhancement, enhancementCost,
    wargear,        // deduplicated, counts stripped
    leaders,        // the characters that joined this unit
    attachment,     // { group, role } for a unit in an attached block
  }]
}
```

Attached units are folded into the army: the leader reads as a character, its
bodyguard as battleline or other, and each character's name is written onto the
unit it joined (`leaders`), so the list reads as one clean army rather than as
blocks.

### Local additions to the shared parser

Four things this app needs are added on top of the upstream parser. All are
additive — no field upstream produces changes meaning — and each is marked in the
source:

| Addition | Why |
|----------|-----|
| `unit.section` | The raw section header, so `ALLIED UNITS` can be routed to allied factions during matching. Upstream buckets it into `other` with everything else. |
| `list.battleSize` | The battle size by name, which an 11th edition list stores to get its Detachment Points budget. Upstream reads the line only for the army total. |
| `unit.enhancementCost` | The `(+20 pts)` an export annotates an enhancement with, subtracted from the unit's points to get the datasheet's own cost. Upstream strips the annotation and keeps only the name. |
| The 10th edition detachment line | 11e writes the detachment with its DP cost, which upstream reads. 10e writes it as a bare line under the battle size, and this app matches enhancements against it. |

### Keeping it in step with upstream

`armyListParser.helpers.js`, `__tests__/armyListParser.helpers.test.js` and
`__tests__/armyListParser.fixtures.js` are ports of the three upstream files. The
test file is the upstream suite verbatim above a fenced block of tests for the
four additions above; keep that fence, so the upstream half can still be diffed
against the source. A parser fix made upstream should arrive here with the test
that proves it.

## From parsed list to cards

`parseGwAppText` (in `gwAppImport.helpers.js`) wraps `parseArmyList` in the shape
the importers consume, then the units go through matching:

### Faction and unit matching

1. `matchFaction` resolves the export's faction name against the datasource.
2. `matchUnitsToDatasheets` matches each unit name to a datasheet — exact first,
   then the parent faction for a subfaction, then allied factions for units under
   an `ALLIED UNITS` header, then a Fuse.js fuzzy pass whose score classifies the
   match as exact / confident / ambiguous / none.
3. The review step shows every unit with its match, and lets the user re-pick or
   skip any of them.

### Size tiers

`getImportUnitSize(card, unit, army)` decides what a unit costs.

11th edition prices a datasheet per size tier, and the list builder matches a
card's `unitSize` against the entries in `card.points` — for repricing when a
detachment changes, and in the unit config modal. A tier invented from the pasted
points would match none of them, so the export's numbers pick one of the card's
own tiers instead:

1. the tier whose size **and** price both match,
2. else the tier whose price matches (the parser can miscount the models of a
   squad whose export lost its indentation),
3. else the tier whose size matches,
4. else the pasted cost, which is what a 10th edition card — no tiers of its own —
   always gets.

The army context (`getArmyContext`) is passed in, so a price scoped to a
detachment or a faction keyword wins over the generic one.

### Weapon filtering

`filterCardWeapons(card, weapons, language)` marks a datasheet's weapon profiles
active or inactive against the loadout the export listed, and drops the wargear
lines that mention none of them.

The names it compares come in two shapes. 10th edition data stores a weapon
profile name and a wargear line as a plain string; 11th edition stores both as a
language-keyed object (`{ en: "Chiron gatling cannon", de: … }`), because only a
datasheet's top-level `name` is resolved when the datasource loads. Both are
resolved with `localize` before they are compared, in the card language from
Settings, which is the language the datasource itself was loaded in.

### Enhancements

The parsed enhancement is matched to the faction's own by name and detachment
(`matchEnhancementsToFaction`), which supplies its cost when the export annotated
it only as an `(Upgrade)`. Its points are subtracted from the unit's before a size
tier is picked, so the datasheet lands on its own price.

### Attached units

The parser writes each character onto the unit it leads (`leaders`), whether the
export states that with an `Attached Unit N` block, a `Leading:` line or a
`Leads:` line. `getImportAttachments(units, cards, army)` turns that into the
list's own model, where the leader card points at its squad with `attachedTo`.

An attachment is only restored when `canAttachTo` allows it for the matched
datasheets, the army's detachments and the leader's enhancement. 10th edition
datasheets carry no `attachesTo` data, so a 10th edition import attaches nothing.
A unit that was skipped in the review step is left out, and so is its attachment.

`getUnattachedLeaderNames(units, cards, army)` names the units the export
attached that the import left on their own. Both importers show those names in a
warning after the import. A datasheet without `attachesTo` data is never named,
so a 10th edition import shows no warning.

`buildCardsFromUnits` applies the result on desktop. The mobile importer passes
it to `createListWithCards` as `attachedToIndex`, because that function assigns
the card uuids.

## The 11th edition army roster

`getImportRoster(parsed, faction)` returns `{ battleSize, detachments }`, which
the importer sets on the list it creates, alongside `factionId`. Both are empty
for an export that states neither and for a faction with no detachments of its
own (10th edition data), so callers can apply it unconditionally.

### Battle size

`matchBattleSize` maps the export's name onto a key of `BATTLE_SIZES`
(`listRoster.helpers.js`) — `Incursion` at 2 DP or `Strike Force` at 3 DP.
A size this edition does not have reads as `null`.

### Detachments

An 11e army holds several detachments and the export writes them as one line
joined by `and` or `+`:

```
Ironstorm Spearhead and Marshal's Household (3 Detachment Points)
```

That line cannot be split on the joiner, because a detachment's own name may
contain one — `Legends of Saga and Song and Saga of the Beastslayer` is two
detachments, not three. So `matchDetachmentsToFaction` searches the faction's own
detachment names inside the line, longest first, each match claiming its words so
a shorter name cannot take them again. The matches are returned in the order the
export names them, capped by `canAddDetachment` at what the battle size can pay
for, so an import can never build a roster the list builder itself would refuse.

## Export

The GW app text export is built by `buildGwAppListText(category, cards, { language, factionName })`
in `src/Helpers/gwAppExport.helpers.js`. The Export modal (`Exporter.jsx`) and the
copy action of the mobile Lists sheet (`ListOverview.jsx`) both use it for
`40k-10e` and `40k-11e`. It follows the title format of the Warhammer 40,000 app
for 11th edition, which this parser and the shared parser of the 40k-ez and gd
streamer apps both read.

The text is written as:

```
<list name> (<total> points)

<faction>
<battle size> (<battle size points> points)
<detachment> and <detachment> (<DP> Detachment Points)
Force Dispositions: <disposition>[, <disposition>]

ATTACHED UNITS

Attached Unit 1

<leader> (<points> points)
  • Attached as: Leader (Character)
  • Warlord
  • Enhancements: <name> (+<cost> pts)

<squad> (<points> points)
  • Attached as: Bodyguard (Battleline)
  • <models>x <squad>
    • <weapon>
    • <quantity>x <paid wargear>

CHARACTERS

<unit> (<points> points)

Exported with https://game-datacards.eu
```

Header rules:

- The faction line is the name of the list's faction, which the caller resolves
  from the datasource. It is left out when the faction is unknown.
- All detachments are written on one line, joined by "and", with the Detachment
  Points they cost together. The import finds each of them again in that line.
- "Detachment Points" is always written in the plural, since that is what the
  parser matches on.
- The force dispositions of all detachments are written once each on a labelled
  line.
- The battle size line is written for a list that stores one, and for an 11e list
  that does not (it falls back to Strike Force, the same default the app shows).
  A 10e list without a stored battle size gets no line.
- The footer starts with "Exported with", which every parser reads as the end of
  the list.

Unit rules:

- Unit points are `getCardDisplayCost`, so the size tier, the enhancement, paid
  wargear and the 11e roster surcharge are all counted and the units add up to
  the header total.
- The model count is written as a model line under the unit, never in the unit
  name. A single model gets a model line only when a loadout follows it.
- Paid wargear is nested under the model line with its quantity.
- Weapons are written only for a card whose loadout was narrowed, which is a card
  with at least one inactive weapon profile. An import from the app leaves a card
  in that state. A card that still has every profile active lists every option of
  the datasheet, so its weapons say nothing about the loadout and are left out.
- A single model without a loadout has no lines under it, and a parser reads its
  model count as unknown.
- Wargear bullets carry no points of their own. Their cost is already in the unit
  line, and a bullet ending in "(+N pts)" is read back as an enhancement.

Attached units:

- A squad with units attached to it (`attachedTo`) is written as one
  `Attached Unit N` block: the attached units first, then the squad.
- An attached unit states its role as `Leader` or `Support`, from
  `getAttachmentType`, followed by `(Character)` when it has that keyword. The
  squad is a `Bodyguard`, followed by `(Battleline)` when it has that keyword.
- A unit whose squad is no longer in the list is written in its own section.
