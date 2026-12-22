---
title: Print Sheet Layout
description: How cards are divided over printed sheets in millimetres - paper and card sizes, presets, two-sided and fold-over placement, and the conversion of older print settings
category: features
tags: [print, pdf, layout, millimetres, duplex, presets]
related:
  - card-data-formats.md
file_locations:
  helpers: src/Helpers/printSheets.helpers.js
  tests: src/Helpers/__tests__/printSheets.helpers.test.js
---

# Print Sheet Layout

`planPrintJob(items, settings)` divides cards over sheets. It is a pure function
and all sizes are in millimetres. The new print page, the browser print and the
PDF export are meant to draw the same result. The current print page does not
use it yet.

## Table of Contents

- [Input](#input)
- [Settings](#settings)
- [Result](#result)
- [Placement rules](#placement-rules)
- [Two-sided and fold over](#two-sided-and-fold-over)
- [Older settings](#older-settings)

## Input

Each item is one printed copy of a card.

| Field | Meaning |
|-------|---------|
| `id` | Any identifier for the caller |
| `group` | `unit`, `stratagem`, `enhancement` or `rule`, see `getPrintGroup(card)` |
| `native` | Rendered size in pixels at 100%. Measure cards with an automatic height first. |
| `hasBack` | Whether the card has a back |

## Settings

Missing settings come from `DEFAULT_PRINT_JOB`.

| Setting | Values |
|---------|--------|
| `paper` | A key of `PAPER_SIZES`, or `{ width, height }` |
| `orientation` | `auto`, `portrait` or `landscape` |
| `margin`, `rowGap`, `columnGap` | Millimetres |
| `sides` | `front`, `back`, `duplex` or `fold` |
| `sizes` | One size per group: `fixedSize({ width, height })` or `fitSize(perSheet)` |

`PRINT_PRESETS` holds ready-made `sizes`.

## Result

| Field | Meaning |
|-------|---------|
| `orientation`, `width`, `height` | The chosen page |
| `flipEdge` | `long` or `short` for `duplex`, otherwise `null` |
| `sheets[].front`, `sheets[].back` | Slots to draw on each side |
| `sheets[].cutBoxes`, `sheets[].foldLines` | Where to draw cutting help and fold lines |
| `unplaced` | Items that do not fit on the paper |

A slot has the box on the page (`x`, `y`, `width`, `height`), a clockwise
`rotation`, the unrotated card size (`cardWidth`, `cardHeight`) and `scale`, the
millimetres per native pixel.

## Placement rules

1. A fixed size is turned to match the card. A 63 x 88 mm sleeve becomes
   88 x 63 mm for a landscape datasheet.
2. Cards are rotated on the page when more of them fit that way.
3. Cards with the same cut size share a sheet. Other sizes start a new sheet.
4. With `auto`, the page orientation is chosen in this order: fewest cards that
   do not fit, fewest sheets, largest cards, fewest rotated cards.

## Two-sided and fold over

`duplex` mirrors the columns on the back. This matches a flip on the long edge
in portrait and on the short edge in landscape, which `flipEdge` reports.

`fold` prints front and back on the same side, with the back upside down below
the front. The user cuts the card out, folds it and glues it.

Cards without a back are printed on the front only.

## Older settings

`migratePrintSettings(settings.printSettings)` converts the settings of the
current print page. Pixels become millimetres. A saved scale becomes a fixed size
per group. Without a saved scale, the number of cards per page is kept.
