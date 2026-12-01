# Changelog

Versions are major.update.fix, such as v3.1.0. Each release to `main` uses a
commit message like "v3.1.0: Message here". When releasing, replace "Unreleased"
with the version number and date.

## Unreleased

**Design**

- BYU header with the white monogram, a new working title ("Humanitarian Health
  Atlas"), IBM Plex Sans, and square corners except on the data flags.
- Narrower, more compact drawer with clearer category boxes.
- Better keyboard support, focus outlines and a skip link.

**Map**

- Simpler light basemap with terrain, fewer labels, our own state names and a
  country border.
- States are 25% transparent so terrain shows through.
- Map credits start closed, behind an (i) button that matches the zoom buttons.

**Colors and statistics**

- Colors use standard deviations instead of quantiles, with plain labels from
  "Much worse" to "Much better" ("Much lower" to "Much higher" if unscored).
- One summary bar replaces the map legend. It follows the mapped layer and the
  selected state, and opens to show color groups and statistics.
- Bars use the map's color groups and show the real min and max.

**Data and files**

- No data values or scores changed. The Child Breastfeeding flag now says the
  negative value also affects that map's average and colors.
- Organized the site into `public/` and `src/`, ready for React, and split
  `app.js` into smaller files without changing how it works.
- Added the map border and label data with its build script, the source CSV (for
  comparison only), `docs/design.md` and this changelog.
- Removed unused code, and set Git to ignore `_temp/`, `_reference/` and `_trash/`.

## v3.0.0

- Replaced AGOL data with Spencer's Nigeria spreadsheet, stored with the site.
- New index with 11 categories. Six are scored, using 27 variables. Variables
  count equally within a category, and scored categories count equally overall.
  Categories with fewer than two variables show "Not Enough Data".
- Red and orange data flags for review. They never change the data.
- A build script that copies spreadsheet values unchanged.

## v2.0.0

- Rebuilt with MapLibre and configurable index categories.

## v1.0.0

- Original Community Health Index site.
