/* The open part of the summary: what each color means, then the statistics. */

import type { ReactNode } from 'react';
import { fmt, fmtShort, signed } from '../lib/format';
import { groupNames, groupOf, type Layer } from '../lib/layers';
import { hasValue, regionName } from '../lib/scoring';
import { onLand } from '../map/colors';
import { useAtlas } from '../state/atlas';

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}

export function Stats({ layer }: { layer: Layer }) {
  const { model, selectedId } = useAtlas();
  const { country, rawRange } = model;
  const units = country.unitPlural;
  const names = groupNames(layer);

  const raw = selectedId == null ? null : layer.value(selectedId);
  const mine = hasValue(raw) ? groupOf(layer, raw) : -1;
  const place = (row: Layer['lowest']) => `${row.name}, ${fmtShort(row.raw, layer.unit)}`;

  return (
    <div className="stats">
      <table>
        <thead>
          <tr>
            <th scope="col">Color Group</th>
            <th scope="col">Values</th>
            <th scope="col">{units.charAt(0).toUpperCase() + units.slice(1)}</th>
          </tr>
        </thead>
        <tbody>
          {layer.classes.map((range, i) => (
            <tr key={names[i]} className={i === mine ? 'mine' : undefined}>
              <th scope="row">
                <span className="swatch" style={{ background: onLand(layer.ramp[i]) }} />
                {names[i]}
              </th>
              <td>
                {!range ? '–'
                  : range.min === range.max ? fmtShort(range.min, layer.unit)
                    : `${fmtShort(range.min)}–${fmtShort(range.max, layer.unit)}`}
              </td>
              <td>{range?.count ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Colors compare the {units} with each other.{' '}
        <b>“Near Average” doesn’t always mean good.</b>{' '}
        Wider colors cover more values, not more {units}. Some maps don’t use all five colors.
      </p>
      <dl>
        <Stat label="Average">{fmtShort(layer.mean, layer.unit)}</Stat>
        <Stat label="Median">{fmtShort(layer.median, layer.unit)}</Stat>
        <Stat label="Standard Deviation (SD)">{fmtShort(layer.sd)}</Stat>
        <Stat label={layer.context ? 'Lowest' : 'Worst'}>{place(layer.lowest)}</Stat>
        <Stat label={layer.context ? 'Highest' : 'Best'}>{place(layer.highest)}</Stat>
        {selectedId != null && hasValue(raw) && (
          <Stat label={`${regionName(country, model.regions[selectedId].properties)} vs. Average`}>
            {signed((raw - layer.mean) / (layer.sd || 1))} SD
          </Stat>
        )}
      </dl>
      <p>
        “Near Average” is within 0.5 SD of the average. “Much” means more than 1.5 SD away.
        Each {country.unitSingular} counts equally, regardless of population.
        {layer.key === 'composite' &&
          ` The index is the equal-weight average of ${model.scoredCategories.length} categories.`}
        {layer.key === 'composite' && rawRange?.applied &&
          ` Scores are rescaled to 0–100 (originally ${fmt(rawRange.min)}–${fmt(rawRange.max)}).`}
      </p>
    </div>
  );
}
