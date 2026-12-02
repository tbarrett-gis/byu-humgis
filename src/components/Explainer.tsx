/* How to read the map. It opens during the tour, and from the (?) map button. */

import { useEffect, useRef } from 'react';
import { FLAGS_ON } from './Flags';
import { titleCase } from '../lib/format';
import { getLayer, groupNames } from '../lib/layers';
import { onLand, RAMP_INDEX } from '../map/colors';
import { useAtlas } from '../state/atlas';
import { Bar } from './Bar';

interface Props {
  open: boolean;
  /** True during the tour, when closing it zooms to the country. */
  touring: boolean;
  onClose: () => void;
}

export function Explainer({ open, touring, onClose }: Props) {
  const { model } = useAtlas();
  const dialog = useRef<HTMLDialogElement>(null);
  const { country } = model;
  const overall = getLayer(model, 'composite');
  const names = groupNames(overall);

  useEffect(() => {
    const el = dialog.current;
    if (open && !el?.open) {
      el?.showModal();
      // Focus the main button without scrolling down to it, so reading starts at the top.
      el?.querySelector<HTMLButtonElement>('.primary-btn')?.focus({ preventScroll: true });
      el?.scrollTo(0, 0);
    }
    if (!open && el?.open) el.close();
  }, [open]);

  return (
    <dialog ref={dialog} className={touring ? 'explainer touring' : 'explainer'} aria-labelledby="explainer-title" onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose(); // the dimmed area around it
      }}>
      <div className="explainer-inner">
        <div className="explainer-head">
          <p className="kicker">How to Read the Atlas</p>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        <h2 id="explainer-title">Health, {titleCase(country.unitSingular)} by {titleCase(country.unitSingular)}</h2>
        <p>
          The atlas compares health conditions across {country.label}’s {model.regions.length}{' '}
          {country.unitPlural}, using national survey data. Each {country.unitSingular} gets an overall
          score from 0 to 100, built from {model.scoredCategories.length} category scores such as{' '}
          {model.scoredCategories.slice(0, 2).map((c) => c.label).join(' and ')}.
        </p>

        <h3>Colors Show Distance from the Average</h3>
        <p>
          Each color shows how far a {country.unitSingular} is from the average of all{' '}
          {country.unitPlural}, measured in <b>standard deviations (SD)</b>. An SD is the typical
          distance between a {country.unitSingular} and the average, so the colors adjust to every
          variable. “Much Worse” always means unusually far behind the other {country.unitPlural},
          whether the map shows literacy, vaccines or clean water.
        </p>
        <ul className="explainer-key">
          {RAMP_INDEX.map((color, i) => (
            <li key={color}>
              <span className="swatch" style={{ background: onLand(color) }} />
              <b>{names[i]}</b>
              <span>{['More than 1.5 SD Worse', '0.5 to 1.5 SD Worse', 'Within 0.5 SD',
                '0.5 to 1.5 SD Better', 'More than 1.5 SD Better'][i]}</span>
            </li>
          ))}
        </ul>
        <p className="explainer-note">
          Colors compare {country.unitPlural} with each other, so “Near Average” doesn’t always mean good.
        </p>

        <h3>Reading the Bars</h3>
        <div className="explainer-bar">
          <Bar layer={overall} value={overall.highest.raw} average={overall.mean} />
        </div>
        <p>
          Each bar runs from the least healthy {country.unitSingular} on the left to the healthiest on
          the right. The thin line is the average, and the dark marker is the {country.unitSingular} you’ve
          selected. When lower values are healthier, such as unemployment, the bar is flipped, so left
          is always less healthy. Open a category to map it, and select <b>Rankings and Statistics</b> for a ranked list and
          more numbers.
        </p>

        <h3>How Scores Are Weighted</h3>
        <p>
          Right now every variable counts equally within its category, and every scored category
          counts equally in the overall score. We’re adding weights from statistical models: the Social
          Vulnerability Index (SoVI), principal component analysis (PCA) and linear regression. When
          they’re ready, use the <b>Gear Button</b> on the map to switch between them.
        </p>

        {FLAGS_ON && (
          <>
            <h3>Data Still Under Review</h3>
            <p>
              <span className="flag flag-error" aria-hidden="true">!</span>
              <span className="flag flag-suggestion" aria-hidden="true">!</span>{' '}
              Red and orange buttons mark values we’re checking with the data team. Hover over one to
              read the note. They never change the data or scores.
            </p>
          </>
        )}

        <div className="explainer-actions">
          <button type="button" className="primary-btn" onClick={onClose}>
            {touring ? <>Explore the Map <span aria-hidden="true">→</span></> : 'Close'}
          </button>
        </div>
      </div>
    </dialog>
  );
}

export function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
