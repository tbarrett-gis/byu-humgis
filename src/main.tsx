/* Starts the site. */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'maplibre-gl/dist/maplibre-gl.css';
import './styles/app.css'; // after MapLibre's styles, because it changes some of them
import { App } from './App';
import { loadModels } from './lib/models';
import type { CountryModel } from './types';

const root = createRoot(document.getElementById('root')!);

let models: CountryModel[] | null = null;
try {
  models = loadModels();
} catch (error) {
  // A mistake in the config or data. Show it instead of a blank page.
  console.error(error);
  root.render(
    <div id="loading">
      <div className="load-err"><b>Could not start the site.</b><br /><br />{String(error)}</div>
    </div>,
  );
}

if (models) root.render(<StrictMode><App models={models} /></StrictMode>);
