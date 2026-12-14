# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the project uses [semantic versioning](https://semver.org/).

## [Unreleased]

## [0.22.0] - 2026-12-14
### Fixed
- **LibreOffice and RTF files open in the browser**: an OpenDocument text, spreadsheet or presentation (.odt,
  .ods, .odp and their templates) or an RTF file is shown as a PDF, as Word, PowerPoint and Excel files are,
  instead of only downloading. Ones attached before open too.

## [0.21.0] - 2026-12-14
### Added
- **Mark up a PDF**: draw, highlight, point with arrows, frame and write on a PDF attached to a record, a
  page at a time, with the lab notebook's editor (Mark up beside the PDF). The marks are drawn into a copy of
  the PDF as shapes and text, not as a picture, so its own text stays sharp and searchable; the copy keeps its
  marks to change later, and the original is kept as it was.

## [0.20.0] - 2026-12-13
### Added
- **Keyboard shortcuts to move between the tools**, for a macropad or the keyboard: Ctrl+Shift+1 to
  Ctrl+Shift+9 open the suite's tools in the order of the icons in the top bar, Ctrl+Shift+0 the suite's front
  page (Control+Shift on a Mac). They work while typing too; each icon's tip shows its shortcut.

## [0.19.0] - 2026-12-12

### Changed
- **The suite's icons in place of typed symbols.** Buttons and marks that showed a typed symbol (✕, ＋, ✎,
  ⟳, ⤓, ↗, ★, ✓) show the matching Trellis Tools glyph: close, add, edit, refresh, download, open in a
  new tab, a selected plant's star and a ticked state. Removing a test, observation, place or file shows
  a bin. The help page shows the same glyphs where it names those buttons. What is printed on a label,
  the label sizes (25.4 × 54 mm) and the × of a cross stay as they were.

## [0.18.0] - 2026-12-11
### Changed
- **The suite's administrator gets no extra rights in the Seed Bank.** The administrator account is
  there to manage accounts and labs on the dashboard, nothing more. Here an administrator is an
  ordinary account: they see and change the lines, seed lots, plants and places of the labs they are a
  member of, as anyone there, and see the other labs of those labs' chair groups; no other lab's records.
  An administrator in no lab sees only their own. A lab's code is chosen by its lead only, and plasmids
  and notebook pages linked from a record open for an administrator only as they would for anyone.

## [0.17.0] - 2026-12-08

### Changed
- **The Seed Bank opens on the section this tab was last in** (plants, say), not lines every time. Kept
  for the tab while the suite's other pages are visited; a new tab starts on lines.

## [0.16.0] - 2026-12-04

### Added
- **Sort a listing by clicking its column headers.** Click to order by that column, click again to
  reverse. The rows are reordered in the table already on screen, so nothing is refetched and the
  ticks you have put in the first column stay where they are.

  Ordering is natural, which is the whole point for codes: ADM-S-0001 before DEMO-S-0002 before
  DEMO-S-0010, never DEMO-S-0010 before DEMO-S-0002. Numbers carry their units, so 95% sorts after
  7%. Dates are the case that needed care — these tables show DD-MM-YYYY, which orders by day
  before year, so a date is turned back into YYYY-MM-DD before comparing; without that, "the
  latest thing added" would have been quietly wrong.

  Blank cells sort last whichever way round the column is: a column of empties at the top is never
  what the person clicking for it wanted. A column with no heading — the tick box — is left alone.

- **An "Added by" column on lines, seed lots and plants**, so you can find your own records among
  a shared lab's. Your own name is marked, because the question this column answers is nearly
  always "which of these are mine"; with the headers sortable, one click on it groups them
  together. A record with no creator recorded shows a dash rather than an empty cell.

## [0.15.1] - 2026-11-29

### Fixed
- **A near miss in a list's tick column ticks the row instead of opening it.** Only the 13px box
  ticked; anywhere else in its cell opened the record, or on Growing unfolded the row, so a slip while
  choosing rows for labels took you out of the list. The whole cell ticks now, in every list that has
  one, and the box is a little larger. A screen reader names each box by its row.
- **A search that finds nothing says so.** It said "Nothing here yet. New to the seed bank?", as
  though the bank were empty, and pointed at the guide for getting started. It now says that nothing
  matches what you searched for, and offers to clear the search.
- **"Labels for selected" says why it cannot be used yet**: tick rows in the first column first. With
  rows ticked it says how many labels it will print.

## [0.15.0] - 2026-11-11

### Added
- **Did not germinate.** A seed lot carries a tick for it, beside *Used up*: the lot was sown and nothing came up.
  It tells a lot whose seed was dead apart from one that simply ran out or was given away, which a used-up lot
  with no plants could not say before. The lot's page says it under the title, the seed lot list says *none*
  where the germination percentage goes, and a family tree says it on the lot.

## [0.14.0] - 2026-11-11

### Added
- **In the Genome Browser.** A line's, lot's or plant's page lists the genomes and tracks tagged with it in the
  Genome Browser, as far as the person may open them there (the Genome Browser decides, by its own sharing), each
  opening the genome or the track. Nothing shows when there are none or the Genome Browser is not in the suite.
  `GENOME_URL` (default `/genome`).

## [0.13.0] - 2026-11-08

### Demo
- **The teaching demo sees only the demo's.** Someone in the suite's demo is not offered a real lab's public plasmids, nor notebook pages beyond the demo's own.

## [0.12.2] - 2026-11-07

### Fixed
- **DYMO Connect still read the label spreadsheet as one column on some computers.** It splits a CSV
  on the list separator in Windows' regional settings, which a browser cannot see (its own language
  can differ), so the separator the labels page guessed could be the wrong one, and a file of commas
  arrived as a single column. The download now also has **`labels-data.xlsx`**, an Excel workbook with
  the same table: its columns are columns on any computer, and every cell is text, so codes keep
  their leading zeros. The README says to import it. `labels-data.csv` is still there, with the
  separator chosen on the labels page.

## [0.12.1] - 2026-11-06

### Fixed
- **DYMO Connect read the whole spreadsheet as one column, and the separator was not the reason.**
  `labels-data.csv` began with a byte-order mark, and with one DYMO Connect's Import data took every
  row as a single cell whichever separator the file used - so a comma file and a semicolon file
  failed the same way. The file is now written without it. Opening the file in Excel and saving it
  again was the workaround, and dropping that mark is the only thing Excel changed in this data,
  which is all plain text. The `labels-design.dymo` file keeps its own mark; that one DYMO Connect
  has always read.

## [0.12.0] - 2026-11-05

### Added
- **A label of the lab's own.** The labels page offers LabTAG's labels; a roll the lab buys that is
  not among them is now measured once — the tag, the spot or cap beside it, and the gap — and offered
  to everyone, in both Lab Stocks and the Seed Bank. Anyone signed in may add, change or remove one
  (the pencil beside the label picker). They are kept by the suite, not in one browser.
- Where DYMO Connect's own name for a roll is known it can be recorded with the label, and the files
  ask for that stock; without it they name none and DYMO Connect prints on the roll in the printer.

### Fixed
- **The spreadsheet for Import data lost every column after the first.** A sticker's lines of text sat
  in one cell with line breaks inside the quotes, and DYMO Connect reads a line break as the end of the
  row whatever the quotes — so the row ended mid-cell and `Cap1` was never seen as a column. Each line
  of a sticker is now a column of its own (Text1, Text1b, Text1c) and a row is one line of the file.
  The columns and the design are read from the same place, so neither can name a field the other lacks.
- **An LWCS label asked DYMO Connect for the wrong template.** The five LWCS labels each copy the DY4
  label of their size, and took its DYMO stock with them: LWCS-506 asked for a 56 x 94 mm shipping
  label for a 33 mm label. A roll now names no stock unless one is recorded for it, and its page is
  the label itself.
- **DYMO Connect read the spreadsheet as one column**, whatever the separator in it, on a computer whose
  programs use the semicolon — Dutch, German, French and most of Europe, where the comma is the decimal
  mark. Opening the file in Excel and saving it again was the way round it. The spreadsheet is now
  written with the separator this computer uses, and the labels page has a picker beside the QR tick
  for the other one.
- Each line of a sticker is sized in its own band, so text on a small label is larger than it was.

## [0.11.1] - 2026-11-05

### Changed
- The Plasmid Editor is now called the **Sequence Editor**. Every mention and link here follows the new
  name. Nothing else changes: the tool is at the same address, and records and links are untouched.

## [0.11.0] - 2026-10-31

### Added
- Every page's top bar now links to **all** the suite's tools, not a few: a row of them beside the tool's own
  name, the one you are on marked, names shown where there is room and icons alone when it is narrow. The list
  is the suite's own (`/tools.json`), so a tool added there appears here too; on its own, outside the suite,
  nothing is added.
- The bar is in two rows: the suite's on top — its tools, the dashboard, help, about and who is signed in —
  and this tool's own pages on the row under it, as the MoClo tool and Lab Stocks already read. A page with no
  pages of its own keeps a single row.
- The pages no longer assume whose lab is running the suite: "the Gardiner Lab" and "the lab's own server"
  are now "your lab" and "your own server", so they read correctly wherever it is deployed.

### Fixed
- The bar's "Trellis Tools" link pointed back at the tool itself instead of the suite's own page.

## [0.10.1] - 2026-10-31

### Added
- An individual plant can be marked **dead** or **discarded**, not only a whole sowing. Opening a row on the
  Growing page now gives each of its plants a tick of its own, so one dead seedling can be marked without its
  neighbours; the row's own tick still takes all of them, and shows when only some are chosen. A plant's own
  page gains a **Mark as…** button, rather than the status being buried in ✎ Edit. On the **Plants** list,
  ticking any number of plants and pressing **Mark as…** marks them all; another lab's are left out of the
  count, as they cannot be changed.

## [0.10.0] - 2026-10-30

### Added
- **About** says much more: what each kind of record holds, the cycle that makes the lineage, how the codes
  are built, how the tools fit together, who sees what, and where the data is kept. It and *How to enter
  seeds, plants and lines* now link to each other.

### Changed
- The Help page is read without signing in, as About is: it explains the seed bank to someone who has no
  account yet.

## [0.9.0] - 2026-10-30

### Changed
- Dates are written day-first, as in Europe: 30-10-2026, and 30-10-2026 16:40 on the 24-hour clock: when a seed
  lot was harvested, a plant sown, a test done or a trait scored, who made or changed a record when, and on
  labels. Stored dates, and the observations' CSV, stay as they were (2026-10-30).

## [0.8.0] - 2026-10-26

### Added
- Word, PowerPoint and Excel files on a line, seed lot, plant or phenotype record open in the browser, without downloading: old and new
  formats (.doc, .docx, .ppt, .pptx, .xls, .xlsx), OpenDocument, RTF and CSV are turned into a PDF by the suite's
  converter (`CONVERTER_URL`) the first time they are opened, and the PDF is kept for the next time. Text files
  (notes, FASTA, GenBank) open as plain text. The original still downloads. Without a converter, office files
  download as before.

## [0.7.0] - 2026-10-24

### Added
- **Where plants grow.** A lab's places (growth chambers, greenhouses, rooms, with their conditions; Places… on
  the Growing page). Sowing chooses the place, a position there and a treatment; a plant's place and treatment
  can be changed (✎ Edit).
- **Growing** tab: every plant still growing, by place, a row per sowing (lot, day, treatment, position) with its
  age in days. Tick rows to move their plants, set their treatment, mark them discarded or dead, print labels,
  or score them.
- **Scoring**: one trait on many plants at once, as a sheet (Score plants… on a seed lot, Score… on Growing).
- **Phenotype summary** on a seed lot and a line: what was recorded on their plants, by trait and treatment
  (mean ± SD and range for measurements, counts for the rest), and every observation as a CSV.
- An observation keeps a measurement's number and unit ("12.5 cm", or 12.5 with the unit cm).
- **Family tree** on every line, seed lot and plant, and for a plasmid (#tree=plasmid:<id>): the plasmid its line
  carries with its glycerol stocks in Lab Stocks, its pedigree and the seeds it came from, all that came of it,
  and the notebook pages about each step. Reads Lab Stocks' database (STOCKS_DATABASE_PATH, /stocks/stocks.db).

- **Chair groups**: the labs of a chair group (set on the suite dashboard's Labs tab) see each other's lines, seed
  lots, plants and places, and their glycerol stocks in family trees, as in Lab Stocks. Only a record's own lab
  changes it: another lab's record opens read-only, saying whose it is, and is marked with its lab in the lists.
  A chair group's line can be a parent of yours, and its plant the father of your cross.

### Changed
- A record's own observations are headed "Observations", beside the new phenotype summary.

## [0.6.0] - 2026-10-23

### Changed
- **Trellis Tools' look**: the header every module shares (Trellis Tools, then this module's icon and name,
  its tabs, the person and Log out), and the suite's palette - green for what you do, brown for structure,
  on warm paper-white - from static/trellis/trellis.css, copied in from the suite (design/sync.sh).
- Trellis Tools' small icons instead of emoji: lines, seed lots and plants, labels, files, Sow, Harvest,
  segregation tests, 3D views and the help page.

## [0.5.3] - 2026-10-23

### Changed
- The suite it runs in is called Trellis Tools, as its About page now say.

## [0.5.2] - 2026-10-23

### Changed
- Someone who has left (archived in the suite) is no longer offered in lists of people; their records stay.

## [0.5.1] - 2026-10-23

### Changed
- Label QR codes open the suite's public address as an administrator set it on the suite dashboard's
  Hosting tab; SUITE_PUBLIC_URL counts until they do.

## [0.5.0] - 2026-10-23

### Changed
- A tick in the header of each list - lines, seed lots, plants, and a lot's plants sown - chooses
  every row it shows (what a search has left) for labels, or none; it is half-ticked when only some
  are chosen.
- The labels page shows and prints the labels as the LabTAG DYMO label chosen, in place of its three
  generic sizes.

### Added
- **Labels for the DYMO LabelWriter, on LabTAG labels.** On the labels page, choose a LabTAG DYMO
  label - the LWCS labels made for the LabelWriter 550, or the DY4 range on LabTAG's DYMO-compatible
  templates page. The page shows the labels as they will print on it, 🖨 Print prints them one to a
  page of the label's size, and ⬇ DYMO files (for the region DYMO Connect is set to) downloads a zip
  for DYMO Connect. The zip holds a ready
  .dymo file for each printed label, to open and print in DYMO Connect, and a design with the labels
  as a spreadsheet, to print many at once with Import data. Each sticker gets its code and lines
  (shrunk to fit) and a QR code where it has room; a cap circle or strip gets the short code; labels
  with several stickers (2 up, dots, tags) are filled in order. The LWCS labels have no published
  template: they are laid out as the DY4 label of the same size, and DYMO Connect takes the roll in
  the printer.

## [0.4.1] - 2026-10-21

### Added
- Seed lots in eLabJournal, as Lab Stocks copies them there: above the lists, how many of the lab's
  are sent, waiting, archived in eLab or failed (each failed lot with the reason), with Send now; on
  a lot's page, its sample in eLab and how it stands, with sending it now or again. Both stay hidden
  when the lab does not copy its seed lots. Needs Lab Stocks 0.4.3 (STOCKS_URL, default /stocks).

## [0.4.0] - 2026-10-20

### Added
- A line's biosafety, stock center and genetics, as the GMO register (and eLabJournal's Plant Seed
  type) asks: permit and biosafety level (empty: the lab's own), GMO type, gene expression, selection
  marker, mutation information, construction method, stock center collection and number, accession
  and a link to the stock center. Lab Stocks sends them to eLab with the line's seed lots.

## [0.3.0] - 2026-10-19

### Changed
- People can be in several labs: they see the records of all of them, and choose which lab a new line
  goes to (a picker at the top, for someone in more than one; their first lab until they choose). A
  seed lot belongs to its line's lab. A lab's code is chosen by that lab's lead.
- Plasmids follow the Plasmid Editor: always the owner's labs', every lab's once public.

## [0.2.0] - 2026-10-15

### Changed
- **Every code starts with its lab's code**, so no two labs' codes are ever the same and you can
  tell from a code whose it is: GL-L-0001 a line, GL-S-0042 a seed lot, GL-P-0012 a plant.
  - Each lab numbers from 1.
  - A lab's code comes from its initials (Gardiner Lab → GL). A clash gets a number (Green Lab → GL2).
  - The lab lead or an admin can choose the code before the lab's first record. After that it is
    fixed, as codes on labels never change.
  - Codes made before this (S-0001) keep working everywhere.

## [0.1.0] - 2026-10-15

The first release.

### Added
- **Help**: how to enter seeds, plants and lines so they can be traced.
  - The three records, and golden rules.
  - Step-by-step routes: seeds from outside, a transformation from dipping to a homozygous T3, a cross.
  - Phenotypes, storage, special cases such as bulk harvests, and fixing mistakes.
  - Linked from the top bar and from empty lists.
- Lines, seed lots and plants, with lineage traced plant by plant, and line pedigrees.
- Harvest a dipped plant **into the transgenic line**: its seeds become that line's T1, traced back to
  the plant.
- A seed lot put in the wrong line can be moved to the right one, until plants are sown from it.
- Sow, harvest (the next generation), cross (a new line and its F1 lot), and found a line from a
  plant (an independent T1 transformant).
- Plasmids carried by each line, from the Plasmid Editor's library.
- Segregation tests with χ² for 3:1 and 15:1, and a homozygosity check.
- Storage locations, amounts, germination and zygosity of seed lots.
- Phenotype records with photos; 3D scans (STL, PLY, OBJ, glTF) in a viewer you can turn; any
  other file.
- Labels with QR codes in three sizes, for seed bags, pots and boxes.
- Links from the Lab Notebook, and the pages that mention each record.
- A lab's stocks are shared within the lab and hidden from other labs; administrators see all.
  Every change is logged.
