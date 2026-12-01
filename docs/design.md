# Design guide

Adapted for this site from the BYU branding and typography notes. It isn't
official BYU guidance, and it doesn't mean BYU has approved the design. Check
[brand.byu.edu](https://brand.byu.edu) before launch.

## Style

- IBM Plex Sans, from Google Fonts. Weights: 400, 500 and 600. Ringside Narrow
  is only for official logo files, and we don't need a license to use those.
- Sentence case, few text colors, and one or two kinds of emphasis at a time.
- Square corners everywhere except the round "!" data flags.
- Compact: 14px main text and nothing under 12px. **This is smaller than BYU's
  suggested 16px or more for online body text**, chosen so the drawer fits more
  data. Use 16px on pages meant for reading.
- Text needs at least 4.5:1 contrast with its background. Everything must be
  usable by keyboard, with a visible focus outline.

| Color | Value | Used for |
| --- | --- | --- |
| BYU navy | `#002E5D` | Header, headings, selected state, open categories |
| BYU blue | `#0047BA` | Links, buttons, focus outlines, active items |
| Tint | `#EDF4FB` | Open, active and hovered items |
| Text | `#24303C`, `#53606D` | Main and secondary text |
| Light gray | `#F6F6F8` | Hovered variables |
| Edges | `#C3CAD2`, `#E3E6EA` | Boxes, dividers |

## Logo

The white BYU monogram is at the top right and links to byu.edu. The site title
is at the top left and links to the main page. Use the official files in
`public/brand/` and don't change them: white on dark, navy on light. BYU's
[monogram rules](https://brand.byu.edu/monogram) say it must be at least 56px
wide, with clear space around it equal to the width of the "B". They don't say
whether a project site may use the monogram alone, so **ask BYU Brand & Creative
before launch**.

## Map

- **Source:** OpenFreeMap vector tiles (OpenStreetMap data), limited to water,
  rivers, country borders and a few names. State names come from our own data.
- **Terrain:** open elevation tiles hosted on AWS. Keep the credits in
  `src/map/basemap.js`.
- **Terrain over the states:** the states are 75% opaque (`FILL_OPACITY`), with
  black-only shadows drawn over them. MapLibre has no Multiply blend mode for
  these layers, but this looks similar. For stronger or softer terrain, change
  `hillshade-exaggeration` in `src/map/basemap.js`.
- **Colors:** `RAMP_INDEX` (orange to blue) is for scores and `RAMP_CONTEXT`
  (brown) is for unscored data. Both are in `src/map/colors.js`. Recheck color-blind
  safety after changing colors or opacity.
- **Summary:** one panel holds the score, main bar and legend for whatever is on
  the map. It stays visible while the drawer scrolls and opens to show statistics.
  It scrolls with the page while open, because it can be taller than the screen.
- **Color groups:** based on standard deviations but given plain names, because
  our readers are healthcare staff. See "Map colors" in the README.
- **Bars:** they run from worst to best state, so when lower is better, the max
  is on the left. Wider colors cover more values, not more states. Bars have
  different scales, so don't compare marker positions between them.
- **Satellite:** not used, because its colors would compete with the data.
