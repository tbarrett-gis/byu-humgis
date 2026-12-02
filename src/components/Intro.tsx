/* The welcome page. It covers the map page, which loads underneath it.
   Taking the tour: the footer slides away, the header shrinks to the map's
   header, the text fades, and the dot globe moves onto the map's globe. */

import type { Stage } from '../state/atlas';
import type { CountryModel } from '../types';
import { DotGlobe } from './DotGlobe';
import { ByuLogo } from './Header';

/** Lists the atlas's countries under the button. Hidden for now. */
const SHOW_COUNTRIES = false;

interface Props {
  stage: Stage;
  models: CountryModel[];
  /** Goes up each time someone comes back to the welcome page. */
  visit: number;
  onStart: () => void;
}

export function Intro({ stage, models, visit, onStart }: Props) {
  const home = stage === 'home';
  const countries = models.map((m) => m.country.label);

  return (
    <div className="intro" data-stage={stage} inert={!home} aria-hidden={!home}>
      <header className="intro-header">
        <span className="intro-site">Humanitarian Health Atlas</span>
        <ByuLogo />
      </header>

      <main className="intro-hero">
        {/* A new key on each return replays the fade-in. */}
        <div className="intro-text" key={visit}>
          <p className="intro-welcome">Welcome to the</p>
          <h1 className="intro-title">Humanitarian Health Atlas</h1>
          <p className="intro-lede">
            An interactive map that compares health conditions across the regions of a country,
            built from national survey data.
          </p>
          <button type="button" className="intro-tour" autoFocus={home} onClick={onStart}>
            Take a Tour <span aria-hidden="true">→</span>
          </button>
          {SHOW_COUNTRIES && (
            <p className="intro-countries">
              <span className="intro-dot" aria-hidden="true" />
              Available Now: {countries.join(', ')}
            </p>
          )}
        </div>
        <div className="intro-globe">
          <DotGlobe stage={stage} models={models} />
        </div>
      </main>

      <footer className="intro-footer">
        <span>Brigham Young University · Provo, Utah 84602</span>
        <span>© {new Date().getFullYear()} Brigham Young University. All rights reserved.</span>
      </footer>
    </div>
  );
}
