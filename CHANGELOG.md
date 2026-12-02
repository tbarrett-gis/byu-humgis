# Changelog

Versions are major.update.fix, such as v3.1.0. Each release to `main` uses a
commit message like "v3.1.0: Message here". When releasing, replace "Unreleased"
with the version number and date.

## v3.2.0 (2026-12-01)

**Welcome page and tour**

- New welcome page at the site's root: BYU header and footer, the title and "Take
  a Tour", and a dot globe showing the atlas's countries. On the tour, the dot
  globe moves onto the map's globe as the drawer slides in, and the explainer's
  navy fade hides the swap to the real globe. The explainer covers colors,
  standard deviations, bars, weighting and data flags. Closing it zooms to
  Nigeria. The map moved to `health-atlas/`, which opens with no intro.
- Country, sea and state names are hidden on the whole-globe view and fade in
  as you zoom closer.
- Gear button (weighting models, only equal weights for now) and (?) button
  (reopens the explainer) under the zoom buttons.

**Drawer and statistics**

- Titles, labels and buttons use Title Case. Full sentences stay in sentence case.
- One category opens at a time, and opening it maps it, so the "Show this category
  on the map" button is gone. It comes back as "Show the category score on the map"
  while one of the category's variables is mapped. Closing a category or pressing
  Escape returns to the overall index.
- The summary box opens a statistics panel on the right (a bottom sheet on
  phones), with every state ranked by distance from the average. It follows the map.
- Escape closes one thing at a time, from the top.

**Framework**

- Rebuilt as a React + TypeScript site with Vite. Run it with `npm run dev`, and
  deploy the `dist/` folder made by `npm run build`. The page looks and scores
  exactly the same.
- Updated MapLibre from 5.6.1 to 5.24.1, which fixes a critical security issue
  (GHSA-jrc7-96c5-q579). It's now installed with npm.
- The data files are now JSON in `src/data/`, and the config is TypeScript.
- Fixed: tabbing to a data flag that was off screen closed its note straight away.
- The drawer now shows while the basemap is still loading.
- Removed the unused navy BYU monogram. The SoVI and PCA recipe PDFs in `docs/`
  are no longer tracked by Git (kept locally and on Box).

## v3.1.0 (2026-12-01)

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
  "Much Worse" to "Much Better" ("Much Lower" to "Much Higher" if unscored).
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
