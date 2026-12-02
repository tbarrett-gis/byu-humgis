/* The navy bar: site title, country tabs and BYU logo. */

import { asset, urlOf } from '../lib/route';
import type { Country } from '../types';

interface Props {
  countries: Country[];
  countryId: string;
  onChange: (id: string) => void;
  onHome: () => void;
}

export function Header({ countries, countryId, onChange, onHome }: Props) {
  return (
    <header>
      <h1>
        <a href={urlOf('home')} onClick={(e) => {
          e.preventDefault();
          onHome();
        }}>Humanitarian Health Atlas</a>
      </h1>
      {/* The tabs only appear when there's more than one country. */}
      {countries.length > 1 && (
        <div className="country-tabs">
          {countries.map((c) => (
            <button key={c.id} type="button" className={c.id === countryId ? 'active' : undefined}
              aria-pressed={c.id === countryId} onClick={() => onChange(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
      )}
      <ByuLogo />
    </header>
  );
}

export function ByuLogo() {
  return (
    <a className="byu-logo" href="https://www.byu.edu/">
      <img src={asset('brand/byu-monogram-white.svg')} alt="Brigham Young University" width="116" height="46" />
    </a>
  );
}
