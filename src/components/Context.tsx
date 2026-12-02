/* Variables that can be mapped but are never scored. */

import { useAtlas } from '../state/atlas';
import { VariableRow } from './VariableRow';

export function Context() {
  const { model } = useAtlas();
  if (!model.context.length) return null;

  return (
    <div className="block">
      <h3 className="sb-heading">Context</h3>
      <p className="sb-hint">
        These describe a place rather than rank its health, so they are excluded from the
        index. They are still mappable.
      </p>
      {model.context.map((v) => <VariableRow key={v.field} variable={v} />)}
    </div>
  );
}
