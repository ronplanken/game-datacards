---
title: Print Sheet Layout
description: How cards are divided over printed sheets in millimetres - paper and card sizes, presets, two-sided and fold-over placement, and the conversion of older print settings
category: features
tags: [print, pdf, layout, millimetres, duplex, presets]
related:
  - card-data-formats.md
file_locations:
  helpers: src/Helpers/printSheets.helpers.js
  card_helpers: src/Helpers/printCards.helpers.js
  page: src/Pages/Print.jsx
  pdf_helpers: src/Helpers/printPdf.helpers.js
  capture_helpers: src/Helpers/printCapture.helpers.js
  pdf_hook: src/Hooks/usePrintPdf.js
  components: src/Components/Print/
  settings_hook: src/Hooks/usePrintJob.js
  measurements_hook: src/Hooks/useCardMeasurements.js
  tests: src/Helpers/__tests__/printSheets.helpers.test.js
---

# Print Sheet Layout

`planPrintJob(items, settings)` divides cards over sheets. It is a pure function
and all sizes are in millimetres. The print page, the browser print and the
PDF export draw the same result. The print page (`/print/:CategoryId`)
uses it for both.

## Table of Contents

- [Input](#input)
- [Settings](#settings)
- [Result](#result)
- [Placement rules](#placement-rules)
- [Two-sided and fold over](#two-sided-and-fold-over)
- [Older settings](#older-settings)
- [The print page](#the-print-page)
- [PDF export](#pdf-export)
- [What's New](#whats-new)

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
| `alignX`, `alignY` | `left`, `center` or `right`, and `top`, `center` or `bottom`. Position of the cards inside the margins. Empty rows and columns do not count. |
| `sides` | `front`, `back`, `duplex` or `fold` |
| `backgrounds`, `cutting` | Colour variant and cutting help. Not used by the layout, only by the drawing. |
| `backOffsets` | Correction in millimetres for the backs of `duplex` sheets, per page orientation: `{ portrait: { x, y }, landscape: { x, y } }` |
| `sizes` | One size per group: `fixedSize({ width, height })`, `fitSize(perSheet)` or `scaleSize(percent)`. 100% is the size on screen. |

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
4. With a number per sheet, cards of one type and orientation get the same cell. The
   cell follows the tallest card, and wider cards are centred in it.
5. With `auto`, the page orientation is chosen in this order: fewest cards that
   do not fit, fewest sheets, largest cards, fewest rotated cards.

## Two-sided and fold over

`duplex` mirrors the columns on the back. This matches a flip on the long edge
in portrait and on the short edge in landscape, which `flipEdge` reports.

### Alignment

Some printers put the back of a sheet a little off. `AlignmentSheets` prints a cross on the
front and a millimetre scale on the back, both in the middle of the page and without the
correction. Against a light, the cross shows where the middle of the front is on the scale of
the back. Those two numbers are the correction, so backs move by exactly that amount. The
correction is stored per orientation, because a printer turns landscape pages and the error
turns with them. It also applies to the sheets in the PDF, and has no effect on one card per
page.

### Fold over

`fold` prints front and back on the same side, with the back upside down below
the front. The user cuts the card out, folds it and glues it.

Cards without a back are printed on the front only.

## Older settings

`migratePrintSettings(settings.printSettings)` converts the settings of the
previous print page (`settings.printSettings`). Pixels become millimetres. A saved scale stays
a percentage. Without a saved scale, the number of cards per page is kept. Settings that
were never changed become the new defaults.

## The print page

- `:CategoryId` is an index in the stored categories or a category `uuid`.
- The job is stored in `settings.printJob`. The number of copies is not stored.
- `CardMeasurer` renders every card once at 100% outside the view. The measured size
  becomes `native`.
- `PrintPager` shows a thumbnail per sheet with an arrow at both ends. Only the thumbnails in
  view are drawn (`src/Helpers/virtualList.helpers.js`). A click on a card name in the list
  opens the first sheet that holds the card.
- `PrintSheet` draws one side of a sheet. All sides are in the page, and only the
  chosen one is visible on screen. Printing shows all of them.
- `.print-sheet` needs `contain: strict`. Without it, Chromium counts the unscaled card
  width as overflow and shrinks the whole print.
- The card styles for screens under 600 px are replaced by the wide styles inside
  `.print-sheet` and `.print-measurer`, so a phone prints the same cards as a desktop.
- On screens under 768 px the setting to show front and back as one card is ignored,
  because the mobile viewer always turns it on.
- The side that is saved on a card (`print_side`) is not used. The Sides setting decides.

## PDF export

`buildPdfPages(plan, job)` turns the plan into PDF pages. `job.pdfPages` is `sheets` for the
sheets of the preview, or `cards` for one page per card in the card size. With backs, every
front is followed by its back, and a card without a back gets an empty page.

`createPrintPdf` writes the file with jsPDF, which is loaded on first use. Every card side is
drawn once and reused for its copies. Cutting marks and fold lines are vector lines.

`captureSlotCard` draws a card from the sheets that are already on the page, with the capture
code of the image export, and saves it as a JPEG image. Text in the PDF is therefore part of
the image. During the export the hidden sheets get `opacity: 0` instead of
`visibility: hidden`, because the capture copies an inherited `visibility`.

`job.pdfDpi` is 150, 300 or 600. An image has at most 16 million pixels, because iOS Safari
does not draw larger ones. The dialog names the real dpi when a card is over that limit.

On a touch device that can share files, the dialog shows a Share button once the PDF is
ready. Browsers only open the share sheet right after a tap.

## What's New

What's New 3.14.0 has a desktop step (`WhatsNewWizard/versions/v3.14.0/`) and a
mobile step (`MobileWhatsNewWizard/versions/v3.14.0/`), each with a screenshot in
`src/Images/whatsnew/`. `PresetSketch` draws the first sheet of every preset with
`planPrintJob`, so the drawings follow the presets. The steps show once the app version is
3.14.0 or higher.
