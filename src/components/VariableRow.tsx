/* One variable. Clicking anywhere on the row maps it. */

import { fmt } from '../lib/format';
import { getLayer } from '../lib/layers';
import { useAtlas } from '../state/atlas';
import type { LayerKey, ReadyIndicator } from '../types';
import { Bar } from './Bar';
import { Flags } from './Flags';

export function VariableRow({ variable }: { variable: ReadyIndicator }) {
  const { model, layerKey, selectedId, setLayer } = useAtlas();

  const key: LayerKey = `ind:${variable.field}`;
  const layer = getLayer(model, key);
  const onMap = layerKey === key;
  const value = selectedId == null ? layer.mean : layer.value(selectedId);
  // Context bars don't show the average line.
  const average = selectedId == null || variable.context ? null : layer.mean;

  return (
    <div className={`ind-row${variable.context ? ' ctx' : ''}${onMap ? ' on-map' : ''}`}
      onClick={() => setLayer(key)} title="Map this indicator">
      <div className="ind-head">
        <span className="ind-name">
          {/* For keyboard users. Its click reaches the row, so it needs no handler. */}
          <button type="button" className="map-link" aria-pressed={onMap}>{variable.label}</button>
          {variable.invert && <> <span className="dim">(Lower Is Better)</span></>}
          <Flags variable={variable} />
        </span>
        <span className="ind-raw">{fmt(value, variable.unit)}</span>
      </div>
      <Bar layer={layer} value={value} average={average} />
    </div>
  );
}
