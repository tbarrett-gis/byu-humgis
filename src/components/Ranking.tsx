/* Every state, best to worst, as bars that grow left or right from the average.
   Bar length is distance from the average in SDs, and the color is the state's
   map color, so the chart and the map always agree. */

import { fmtShort, signed } from '../lib/format';
import { groupOf, orient, type Layer } from '../lib/layers';
import { titleCase } from '../lib/format';
import { onLand } from '../map/colors';
import { useAtlas } from '../state/atlas';

/** The color-group edges, in SDs, drawn as faint guide lines. */
const GUIDES = [-1.5, -0.5, 0.5, 1.5];

export function Ranking({ layer }: { layer: Layer }) {
  const { model, selectedId, select } = useAtlas();
  const { country } = model;
  const mean = orient(layer, layer.mean), sd = layer.sd || 1;
  const rows = [...layer.rows].reverse().map((r) => ({ ...r, z: (r.x - mean) / sd }));
  // At least ±2 SD, so small spreads don't look dramatic.
  const reach = Math.max(2, ...rows.map((r) => Math.abs(r.z)));
  const at = (z: number) => 50 + (z / reach) * 50;

  return (
    <div className="ranking">
      <h3 className="panel-heading">
        All {rows.length} {titleCase(country.unitPlural)}, {layer.context ? 'Highest to Lowest' : 'Healthiest First'}
      </h3>
      <div className="rank-axis" aria-hidden="true">
        <span>{layer.context ? 'Lower' : 'Worse'}</span>
        <span>Average</span>
        <span>{layer.context ? 'Higher' : 'Better'}</span>
      </div>
      <ol className="rank-list">
        {rows.map((r, i) => {
          const tied = i > 0 && rows[i - 1].x === r.x;
          const rank = tied ? null : i + 1;
          return (
            <li key={r.id}>
              <button type="button" className={r.id === selectedId ? 'rank-row mine' : 'rank-row'}
                onClick={() => select(r.id)} aria-current={r.id === selectedId || undefined}
                title={`${r.name}: ${fmtShort(r.raw, layer.unit)}, ${signed(r.z)} SD from the average`}>
                <span className="rank-n">{rank ?? '='}</span>
                <span className="rank-name">{r.name}</span>
                <span className="rank-track">
                  {GUIDES.map((g) => <i key={g} className="rank-guide" style={{ left: `${at(g)}%` }} />)}
                  <i className="rank-zero" />
                  <span className="rank-bar" style={{
                    left: `${Math.min(at(r.z), 50)}%`,
                    width: `${Math.max(Math.abs(at(r.z) - 50), 0.6)}%`,
                    background: onLand(layer.ramp[groupOf(layer, r.raw)]),
                  }} />
                </span>
                <span className="rank-val">{fmtShort(r.raw, layer.unit)}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <p className="panel-note">
        Bars show how far each {country.unitSingular} is from the average, in standard deviations.
        Faint lines mark the color-group edges. Select a {country.unitSingular} to zoom to it.
      </p>
    </div>
  );
}
