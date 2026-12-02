/* The gear button's panel: choose how scores are weighted. Only equal weights
   work for now. The model options are placeholders until the statistics
   component is built. */

import { useEffect, useRef } from 'react';
import { useAtlas } from '../state/atlas';
import { CloseIcon } from './Explainer';

const MODELS = [
  { id: 'equal', label: 'Equal Weights',
    detail: 'Every variable counts equally within its category, and every scored category counts equally overall.' },
  { id: 'sovi', label: 'SoVI', detail: 'Social Vulnerability Index method.' },
  { id: 'pca', label: 'PCA', detail: 'Weights from principal component analysis.' },
  { id: 'regression', label: 'Linear Regression', detail: 'Weights from a regression on a health outcome.' },
];

export function WeightsPanel() {
  const { setWeightsOpen } = useAtlas();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panel.current?.querySelector<HTMLInputElement>('input:checked')?.focus();
    // A click outside closes it, except on the gear button, which toggles it.
    const close = (e: MouseEvent) => {
      if (e.target instanceof Node && !panel.current?.contains(e.target) &&
          !(e.target instanceof Element && e.target.closest('.atlas-ctrl[data-gear]'))) {
        setWeightsOpen(false);
      }
    };
    document.addEventListener('click', close, true);
    return () => document.removeEventListener('click', close, true);
  }, [setWeightsOpen]);

  return (
    <div className="weights-panel" ref={panel} role="dialog" aria-labelledby="weights-title">
      <div className="panel-head">
        <div>
          <p className="kicker">Weighting Model</p>
          <h2 id="weights-title" className="panel-title">How Scores Are Combined</h2>
        </div>
        <button type="button" className="icon-btn" aria-label="Close (Esc)" onClick={() => setWeightsOpen(false)}>
          <CloseIcon />
        </button>
      </div>
      <fieldset>
        <legend className="sr-only">Weighting Model</legend>
        {MODELS.map((m) => {
          const ready = m.id === 'equal';
          return (
            <label key={m.id} className={ready ? 'model' : 'model soon'}>
              <input type="radio" name="model" value={m.id} defaultChecked={ready} disabled={!ready} />
              <span>
                <span className="model-name">
                  {m.label}{!ready && <span className="soon-tag">Coming Soon</span>}
                </span>
                <span className="model-detail">{m.detail}</span>
              </span>
            </label>
          );
        })}
      </fieldset>
    </div>
  );
}
