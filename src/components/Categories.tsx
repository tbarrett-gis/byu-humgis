/* The category accordion. One category is open at a time, and opening it maps
   it. Each variable inside maps itself. Closing it goes back to the overall index. */

import { fmt } from '../lib/format';
import { getLayer } from '../lib/layers';
import { categoryIndicators, hasValue, percentileOf } from '../lib/scoring';
import { useAtlas } from '../state/atlas';
import type { Category, LayerKey } from '../types';
import { Bar } from './Bar';
import { Toggle } from './Toggle';
import { VariableRow } from './VariableRow';

export function Categories() {
  const { model } = useAtlas();
  // Every category is always shown. One with too few variables has no score
  // ("Not Enough Data"), but still opens to show the variables it does have.
  return (
    <div className="block">
      <h3 className="sb-heading">Index Categories</h3>
      {model.schema.categories.map((cat) => (
        <CategoryRow key={cat.id} category={cat} />
      ))}
    </div>
  );
}

function CategoryRow({ category }: { category: Category }) {
  const { model, layerKey, selectedId, openCategory, toggleCategory } = useAtlas();
  const open = openCategory === category.id;

  const key: LayerKey = `cat:${category.id}`;
  const layer = model.scoredCategories.includes(category) ? getLayer(model, key) : null;
  const value = !layer ? null : selectedId == null ? layer.mean : layer.value(selectedId);

  const className = ['cat-row', layerKey === key && 'on-map', open && 'open', !layer && 'absent']
    .filter(Boolean).join(' ');

  return (
    <div className={className}>
      {/* The whole header, including the bar, opens and closes the category. */}
      <Toggle className="cat-toggle" open={open} onToggle={() => toggleCategory(category)}>
        <div className="cat-head">
          <span className="cat-caret" aria-hidden="true" />
          <span className="cat-name">{category.label}</span>
          <span className="cat-val">{layer ? fmt(value) : 'Not Enough Data'}</span>
        </div>
        {layer
          ? <Bar layer={layer} value={value} average={selectedId == null ? null : layer.mean} />
          : <div className="track track-null" />}
      </Toggle>
      {open && <CategoryBody category={category} value={value} />}
    </div>
  );
}

function CategoryBody({ category, value }: { category: Category; value: number | null }) {
  const { model, layerKey, selectedId, setLayer } = useAtlas();
  const { country, schema } = model;

  const key: LayerKey = `cat:${category.id}`;
  const onMap = layerKey === key;
  const scored = model.scoredCategories.includes(category);
  const variables = categoryIndicators(model.indicators, category.id);
  const planned = country.planned[category.id] ?? [];
  const percentile = scored && selectedId != null
    ? percentileOf(value, model.scores.map((s) => s.categories[category.id]).filter(hasValue))
    : null;

  return (
    <div className="cat-body">
      <p className="cat-note">{category.description}</p>
      {percentile != null && (
        <p className="cat-note">Healthier than <b>{percentile}%</b> of {country.unitPlural}.</p>
      )}
      {/* Opening a category maps it. This only shows once one of its variables is
          on the map instead. */}
      {scored ? (!onMap && (
        <button type="button" className="map-btn" onClick={() => setLayer(key)}>
          Show the Category Score on the Map
        </button>
      )) : (
        <p className="cat-note">
          {variables.length
            ? `A category needs at least ${schema.scoring.minIndicatorsPerCategory} variables to be ` +
              'scored, so this one isn’t included in the overall index. You can still map its variable.'
            : 'Data forthcoming. This category isn’t included in the overall index yet.'}
        </p>
      )}
      {variables.length > 0 && (
        <div className="ind-list">
          {variables.map((v) => <VariableRow key={v.field} variable={v} />)}
        </div>
      )}
      {/* Variables the client wants that have no data yet. */}
      {planned.length > 0 && (
        <div className="planned">
          <h4>Planned Indicators</h4>
          <ul>{planned.map((name) => <li key={name}>{name}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
