/* The score, main bar and map legend in one, for whatever is on the map. It
   stays at the top as the drawer scrolls, and opens the statistics panel. */

import { fmtShort } from '../lib/format';
import { barPos, getLayer, groupNames, groupOf, inSentence, orient } from '../lib/layers';
import { hasValue } from '../lib/scoring';
import { useAtlas } from '../state/atlas';
import { MinMax, Track } from './Bar';
import { Toggle } from './Toggle';

export function Summary() {
  const { model, layerKey, selectedId, statsOpen, setStatsOpen, showOverall } = useAtlas();

  const layer = getLayer(model, layerKey);
  const raw = selectedId == null ? null : layer.value(selectedId);
  const averageAt = barPos(layer, layer.mean);

  let note: string;
  if (selectedId == null) {
    note = `Average of ${layer.xs.length} ${model.country.unitPlural}` +
      (layer.context ? '. Not part of the index.'
        : layer.invert ? '. Lower is healthier.' : '. Higher is healthier.');
  } else if (!hasValue(raw)) {
    note = 'No data';
  } else {
    // Rank 1 is the healthiest. Tied states share a rank.
    const rank = 1 + layer.xs.filter((x) => x > orient(layer, raw)).length;
    const group = groupOf(layer, raw);
    note = (layer.context ? '' : `Rank ${rank} of ${layer.xs.length}. `) +
      inSentence(groupNames(layer)[group]) + (group === 2 ? '.' : ' than average.');
  }

  return (
    <section className={statsOpen ? 'summary open' : 'summary'} aria-label="On the map">
      <Toggle className="summary-toggle" open={statsOpen} onToggle={() => setStatsOpen(!statsOpen)}
        controls="stats-panel" title={`${statsOpen ? 'Hide' : 'Show'} rankings and statistics`}>
        <p className="kicker summary-kicker">On the Map</p>
        <div className="summary-head">
          <h3 className="sb-heading">{layer.title}</h3>
          <span className="score-value">
            {fmtShort(selectedId == null ? layer.mean : raw, layer.unit.trim() === '%' ? '%' : '')}
          </span>
        </div>
        <p className="sb-sub">{note}</p>
        <div className="avg-label">
          <span style={{ left: `clamp(44px, ${averageAt}%, calc(100% - 44px))` }}>
            Average{selectedId != null && ` ${fmtShort(layer.mean, layer.unit)}`}
          </span>
        </div>
        <Track className="main-track" layer={layer} value={raw} average={layer.mean} />
        <MinMax layer={layer} />
        <div className="bar-ends bar-names">
          <span>{layer.context ? 'Lower' : 'Worse'} than Average</span>
          <span>{layer.context ? 'Higher' : 'Better'} than Average</span>
        </div>
        <span className="stats-cue">
          {statsOpen ? 'Hide Statistics' : 'Rankings and Statistics'}
          <span className="stats-cue-arrow" aria-hidden="true">{statsOpen ? '‹' : '›'}</span>
        </span>
      </Toggle>
      {layerKey !== 'composite' && (
        <button type="button" className="text-btn" onClick={showOverall}>
          Back to the Overall Index
        </button>
      )}
    </section>
  );
}
