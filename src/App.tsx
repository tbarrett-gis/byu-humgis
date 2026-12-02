/* The whole site, and what it's showing. */

import { useEffect, useEffectEvent, useState } from 'react';
import { Drawer } from './components/Drawer';
import { Explainer } from './components/Explainer';
import { FlagNote } from './components/Flags';
import { Header } from './components/Header';
import { Intro } from './components/Intro';
import { StatsPanel } from './components/StatsPanel';
import { currentPage, navigate, REDUCED_MOTION } from './lib/route';
import { MapView } from './map/MapView';
import { AtlasContext, type OpenFlag, type Stage } from './state/atlas';
import type { Category, CountryModel, LayerKey } from './types';

// The tour, in milliseconds: the welcome page turns into the map page (the dot
// globe moves and the drawer slides in), then a short beat to see it, then the
// explainer's navy fade covers the swap from the dot globe to the real globe.
const MOVE = REDUCED_MOTION ? 0 : 1000;
const BEAT = REDUCED_MOTION ? 0 : 400;

export function App({ models }: { models: CountryModel[] }) {
  const [countryId, setCountryId] = useState(models[0].country.id);
  const [layerKey, setLayer] = useState<LayerKey>('composite');
  const [selectedId, select] = useState<number | null>(null);
  const [openCategory, setOpenCategory] = useState<string | null>(null);
  const [statsOpen, setStatsOpen] = useState(false);
  const [weightsOpen, setWeightsOpen] = useState(false);
  const [explainerOpen, setExplainerOpen] = useState(false);
  const [openFlag, setOpenFlag] = useState<OpenFlag | null>(null);

  // Opening the site at its root shows the welcome page. Opening health-atlas/
  // directly goes straight to the map, with no intro.
  const [stage, setStage] = useState<Stage>(() => (currentPage() === 'home' ? 'home' : 'map'));
  const [introShown, setIntroShown] = useState(stage === 'home');
  const [visit, setVisit] = useState(0);

  const model = models.find((m) => m.country.id === countryId) ?? models[0];
  const missing = models.filter((m) => m.missing.length)
    .map((m) => `${m.country.label}: ${m.missing.join(', ')}`);

  function showOverall() {
    setOpenCategory(null);
    setLayer('composite');
    setStatsOpen(false);
  }

  function toggleCategory(category: Category) {
    if (openCategory === category.id) {
      showOverall();
      return;
    }
    setOpenCategory(category.id);
    // A category without a score can still open, but the map shows the overall index.
    setLayer(model.scoredCategories.includes(category) ? `cat:${category.id}` : 'composite');
  }

  function setCountry(id: string) {
    if (id === countryId) return;
    setCountryId(id);
    select(null);
    showOverall();
  }

  /* ---------------------------------------------------------------- intro */

  function goHome() {
    navigate('home');
    setStage('home');
    setIntroShown(true);
    setVisit((v) => v + 1);
    setExplainerOpen(false);
    setWeightsOpen(false);
  }

  function startTour() {
    setStage('leaving');
  }

  useEffect(() => {
    if (stage !== 'leaving') return;
    const timer = setTimeout(() => {
      navigate('atlas');
      setStage('globe');
      setExplainerOpen(true);
    }, MOVE + BEAT);
    return () => clearTimeout(timer);
  }, [stage]);

  function closeExplainer() {
    setExplainerOpen(false);
    if (stage === 'globe') setStage('map');
  }

  // The browser's back and forward buttons.
  useEffect(() => {
    const onPopState = () => {
      if (currentPage() === 'home') {
        goHome();
      } else {
        setExplainerOpen(false);
        setStage('map');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  /* --------------------------------------------------------------- Escape */

  // Each press closes the top thing that's open. The explainer, a <dialog>,
  // handles its own Escape.
  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== 'Escape' || stage !== 'map' || document.querySelector('dialog[open]')) return;
    if (e.target instanceof HTMLElement && e.target.matches('input[type="text"], textarea, [contenteditable]')) return;
    if (openFlag) setOpenFlag(null);
    else if (weightsOpen) setWeightsOpen(false);
    else if (statsOpen) setStatsOpen(false);
    else if (openCategory || layerKey !== 'composite') showOverall();
    else if (selectedId != null) select(null);
    else return;
    e.preventDefault();
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKeyDown(e);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  const offStage = stage === 'home' || stage === 'leaving';

  return (
    <AtlasContext value={{
      model, stage, layerKey, selectedId, openCategory, statsOpen, weightsOpen, openFlag,
      setLayer, select, toggleCategory, showOverall, setStatsOpen, setWeightsOpen,
      openExplainer: () => setExplainerOpen(true), setOpenFlag,
    }}>
      {!offStage && <a className="skip-link" href="#sidebar">Skip to Scores</a>}
      <div id="app" data-stage={stage} inert={offStage}>
        <Header countries={models.map((m) => m.country)} countryId={model.country.id}
          onChange={setCountry} onHome={goHome} />
        {missing.length > 0 && (
          <div id="banner">
            ⚑ Columns missing from the data and excluded from scoring: {missing.join(' | ')}
          </div>
        )}
        <main id="main">
          <Drawer />
          <MapView />
          {statsOpen && <StatsPanel />}
        </main>
      </div>
      {introShown && <Intro stage={stage} models={models} visit={visit} onStart={startTour} />}
      <Explainer open={explainerOpen} touring={stage === 'globe'} onClose={closeExplainer} />
      <FlagNote />
    </AtlasContext>
  );
}
