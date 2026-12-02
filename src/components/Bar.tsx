/* Color bars. */

import { fmtShort } from '../lib/format';
import { barColors, barPos, type Layer } from '../lib/layers';
import { hasValue } from '../lib/scoring';

interface TrackProps {
  layer: Layer;
  /** Where to put the marker. */
  value: number | null;
  /** Where to put the thin average line. */
  average?: number | null;
  className?: string;
}

export function Track({ layer, value, average, className = '' }: TrackProps) {
  return (
    <div className={`track ${className}`.trim()} style={{ background: barColors(layer) }}>
      {hasValue(average) && <div className="tk-avg" style={{ left: `${barPos(layer, average)}%` }} />}
      {hasValue(value) && <div className="tk-mark" style={{ left: `${barPos(layer, value)}%` }} />}
    </div>
  );
}

/** The real min and max. When lower is better, the max is on the left. */
export function MinMax({ layer }: { layer: Layer }) {
  const min = <span>Min {fmtShort(layer.all.min, layer.unit)}</span>;
  const max = <span>Max {fmtShort(layer.all.max, layer.unit)}</span>;
  return (
    <div className="bar-ends">
      {layer.invert ? <>{max}{min}</> : <>{min}{max}</>}
    </div>
  );
}

/** A small bar for one category or variable. */
export function Bar(props: TrackProps) {
  return (
    <>
      <Track {...props} />
      <MinMax layer={props.layer} />
    </>
  );
}
