/* The drawer on the left. */

import { regionName } from '../lib/scoring';
import { useAtlas } from '../state/atlas';
import { Categories } from './Categories';
import { Context } from './Context';
import { Summary } from './Summary';

export function Drawer() {
  const { model, selectedId, select } = useAtlas();
  const { country, regions } = model;

  return (
    <section id="sidebar" tabIndex={-1} aria-label="Scores">
      <div id="sidebar-content">
        {selectedId == null ? (
          <div className="block">
            <h2 className="sb-title">{country.label}</h2>
            <p className="sb-hint">Select a {country.unitSingular}, category or variable to explore.</p>
          </div>
        ) : (
          <>
            <button type="button" className="back-btn" onClick={() => select(null)}
              title="Return to the country overview (Esc)">
              <span className="back-arrow" aria-hidden="true">‹</span>
              <span>Back to {country.label} Overview</span>
              <kbd className="back-kbd">Esc</kbd>
            </button>
            <div className="block">
              <h2 className="sb-title">{regionName(country, regions[selectedId].properties)}</h2>
            </div>
          </>
        )}
        <Summary />
        <Categories />
        <Context />
      </div>
    </section>
  );
}
