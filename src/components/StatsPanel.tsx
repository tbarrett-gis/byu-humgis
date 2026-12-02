/* The panel on the right: rankings and statistics for whatever is on the map.
   It updates when the map changes. */

import { getLayer } from '../lib/layers';
import { useAtlas } from '../state/atlas';
import { CloseIcon } from './Explainer';
import { Ranking } from './Ranking';
import { Stats } from './Stats';

export function StatsPanel() {
  const { model, layerKey, setStatsOpen } = useAtlas();
  const layer = getLayer(model, layerKey);

  return (
    <aside id="stats-panel" aria-labelledby="stats-title">
      <div className="panel-head">
        <div>
          <p className="kicker">Statistics</p>
          <h2 id="stats-title" className="panel-title">{layer.title}</h2>
        </div>
        <button type="button" className="icon-btn" aria-label="Close Statistics (Esc)"
          title="Close (Esc)" onClick={() => setStatsOpen(false)}>
          <CloseIcon />
        </button>
      </div>
      <div className="panel-body" key={layerKey}>
        <Ranking layer={layer} />
        <h3 className="panel-heading">Color Groups and Statistics</h3>
        <Stats layer={layer} />
      </div>
    </aside>
  );
}
