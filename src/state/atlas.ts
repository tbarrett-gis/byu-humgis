/* What the page is showing. App.tsx holds it, and any component can read it
   with useAtlas(). */

import { createContext, useContext } from 'react';
import type { Category, CountryModel, FlagLevel, LayerKey } from '../types';

/** The data flag note that's open, and the button it belongs to. */
export interface OpenFlag {
  button: HTMLElement;
  field: string;
  level: FlagLevel;
}

/**
 * Where the intro is up to.
 * home:    the welcome page
 * leaving: it turns into the map page: the drawer slides in, the dot globe moves
 * globe:   the explainer covers the swap to the real globe, which spins
 * map:     the map zooms to the country, and the intro is over
 */
export type Stage = 'home' | 'leaving' | 'globe' | 'map';

export interface Atlas {
  model: CountryModel;
  stage: Stage;
  layerKey: LayerKey;
  /** The selected state's id, or null for the whole country. */
  selectedId: number | null;
  /** Only one category is open at a time, and it's on the map. */
  openCategory: string | null;
  statsOpen: boolean;
  weightsOpen: boolean;
  openFlag: OpenFlag | null;
  setLayer: (key: LayerKey) => void;
  select: (id: number | null) => void;
  toggleCategory: (category: Category) => void;
  /** Close the open category and go back to the overall index. */
  showOverall: () => void;
  setStatsOpen: (open: boolean) => void;
  setWeightsOpen: (open: boolean) => void;
  openExplainer: () => void;
  setOpenFlag: (flag: OpenFlag | null) => void;
}

export const AtlasContext = createContext<Atlas | null>(null);

export function useAtlas(): Atlas {
  const atlas = useContext(AtlasContext);
  if (!atlas) throw new Error('useAtlas() only works inside <App>.');
  return atlas;
}
