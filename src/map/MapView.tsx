/* The map. MapLibre draws it; the effects here keep it in step with React. */

import {
  AttributionControl, Map as MapLibreMap, NavigationControl, Popup, type MapLayerMouseEvent,
} from 'maplibre-gl';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { WeightsPanel } from '../components/WeightsPanel';
import { fmt } from '../lib/format';
import { GLOBE_LAT, GLOBE_SPIN, globeSpin, globeZoom, mapGlobe } from '../lib/globe';
import { getLayer } from '../lib/layers';
import { REDUCED_MOTION } from '../lib/route';
import { regionName } from '../lib/scoring';
import { useAtlas } from '../state/atlas';
import { BASEMAP_URL, buildBasemap } from './basemap';
import { ButtonsControl, GEAR_ICON, HELP_ICON } from './buttons';
import { fitTo } from './camera';
import {
  addStateLayers, showCountry, showLayer, showSelection, STATES, STATES_FILL,
} from './state-layers';

const SLOW_MS = 20000;
const SELECTED_ZOOM = 7.5;
/** The point `degrees` of arc from `from`, heading `bearing` degrees. */
function destination(from: { lng: number; lat: number }, degrees: number, bearing: number) {
  const r = Math.PI / 180, d = degrees * r, b = bearing * r;
  const lat1 = from.lat * r, lng1 = from.lng * r;
  // Rounding can push this just past ±1, which asin can't take.
  const lat2 = Math.asin(Math.min(1, Math.max(-1, Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b))));
  const lng2 = lng1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));
  return { lng: lng2 / r, lat: lat2 / r };
}

/** Below this zoom, the map is showing the globe. */
const GLOBE_ZOOM = 3.5;

/** The whole globe, matching the welcome page's dot globe as it hands over. */
function globeView(el: HTMLElement) {
  return { center: [globeSpin.lng, GLOBE_LAT] as [number, number], zoom: globeZoom(el.clientHeight) };
}

interface Handlers {
  onGear: () => void;
  onHelp: () => void;
}

function createMap(container: HTMLElement, center: [number, number], zoom: number, on: Handlers) {
  const map = new MapLibreMap({
    container, center, zoom,
    // Tiles pop in rather than cross-fading. On a slow link the fade reads as lag.
    fadeDuration: 0,
    attributionControl: false,
  });
  map.setStyle(BASEMAP_URL, { transformStyle: buildBasemap });
  map.addControl(new AttributionControl({ compact: true }), 'bottom-right');
  // MapLibre opens the credits when it first adds this class. Adding it now keeps
  // them closed until someone clicks the (i) button.
  const credits = container.querySelector('.maplibregl-ctrl-attrib');
  credits?.classList.add('maplibregl-compact');
  credits?.removeAttribute('open');
  map.addControl(new NavigationControl({ visualizePitch: true }), 'top-right');
  map.addControl(new ButtonsControl([
    { label: 'Weighting Model', icon: GEAR_ICON, onClick: on.onGear },
    { label: 'How to Read This Map', icon: HELP_ICON, onClick: on.onHelp },
  ]), 'top-right');
  container.querySelector('.atlas-ctrl')?.setAttribute('data-gear', '');

  map.on('error', (e) => console.warn('[Map]', e.error));
  map.on('style.load', () => {
    map.setProjection({ type: 'globe' });
    map.setSky({
      'sky-color': '#A8C3DA', 'sky-horizon-blend': 0.6,
      'horizon-color': '#F5F2EB', 'horizon-fog-blend': 0.6,
      'fog-color': '#EBE7DD', 'fog-ground-blend': 0.05,
    });
  });
  return map;
}

export function MapView() {
  const {
    model, stage, layerKey, selectedId, statsOpen, weightsOpen, select, setWeightsOpen, openExplainer,
  } = useAtlas();
  const layer = getLayer(model, layerKey);

  const container = useRef<HTMLDivElement>(null);
  // The map that exists now. When Vite reloads this file, effects can briefly
  // still hold the old, removed map, so they check it against this first.
  const current = useRef<MapLibreMap | null>(null);
  const fitted = useRef<MapLibreMap | null>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null); // set once it has loaded
  const [problem, setProblem] = useState<string | null>(null);

  const startView = useEffectEvent((el: HTMLElement) => {
    const { center, zoom } = model.country;
    return stage === 'map' ? { center, zoom } : globeView(el);
  });
  const handlers = {
    onGear: useEffectEvent(() => setWeightsOpen(!weightsOpen)),
    onHelp: useEffectEvent(() => openExplainer()),
  };

  const popupContent = useEffectEvent((id: number) => {
    const name = document.createElement('b');
    name.textContent = regionName(model.country, model.regions[id].properties);
    const content = document.createElement('div');
    content.append(name, document.createElement('br'), `${layer.title}: ${fmt(layer.value(id), layer.unit)}`);
    return content;
  });

  const clickState = useEffectEvent((id: number) => {
    // Clicking the selected state again brings it back into view.
    if (id === selectedId && current.current) {
      fitTo(current.current, model.regions[id], { maxZoom: SELECTED_ZOOM });
    }
    select(id);
  });

  // Create the map once, and remove it when the page closes.
  useEffect(() => {
    if (!container.current) return;
    let created: MapLibreMap;
    try {
      const { center, zoom } = startView(container.current);
      created = createMap(container.current, center, zoom, {
        onGear: () => handlers.onGear(), onHelp: () => handlers.onHelp(),
      });
    } catch (error) {
      console.error('[Map]', error);
      setProblem('This browser may not support WebGL, which the map needs.');
      return;
    }
    current.current = created;
    const slow = setTimeout(() => {
      setProblem('The basemap is taking too long to load. Check your internet connection.');
    }, SLOW_MS);

    const popup = new Popup({ closeButton: false, closeOnClick: false, offset: 10 });
    let hoverId: number | null = null;
    const hover = (id: number | null) => {
      if (id === hoverId) return;
      if (hoverId != null) created.setFeatureState({ source: STATES, id: hoverId }, { hover: false });
      if (id != null) created.setFeatureState({ source: STATES, id }, { hover: true });
      hoverId = id;
    };
    const idOf = (e: MapLayerMouseEvent) => Number(e.features?.[0]?.id);

    created.on('load', () => {
      clearTimeout(slow);
      addStateLayers(created);
      created.on('mousemove', STATES_FILL, (e) => {
        created.getCanvas().style.cursor = 'pointer';
        hover(idOf(e));
        popup.setLngLat(e.lngLat).setDOMContent(popupContent(idOf(e))).addTo(created);
      });
      created.on('mouseleave', STATES_FILL, () => {
        created.getCanvas().style.cursor = '';
        hover(null);
        popup.remove();
      });
      created.on('click', STATES_FILL, (e) => clickState(idOf(e)));
      setProblem(null);
      setMap(created);
    });

    // The globe's on-screen center and diameter: the farthest point of the
    // globe's edge from its center, found by projecting points around a circle
    // 90° from the center. Used by the welcome page's dot globe.
    mapGlobe.measure = () => {
      if (!container.current) return null;
      try {
        return measureGlobe(container.current);
      } catch (error) {
        console.warn('[Map] Could not measure the globe:', error);
        return null; // the dot globe uses its estimate instead
      }
    };
    const measureGlobe = (el: HTMLElement) => {
      const box = el.getBoundingClientRect();
      const view = globeView(el);
      const center = { lng: view.center[0], lat: view.center[1] };
      const camera = { center: created.getCenter(), zoom: created.getZoom() };
      created.jumpTo(view);
      const middle = created.project(center);
      let radius = 0;
      for (let angle = 0; angle < 360; angle += 15) {
        for (let reach = 60; reach <= 90; reach += 1) {
          const point = created.project(destination(center, reach, angle));
          const distance = Math.hypot(point.x - middle.x, point.y - middle.y);
          if (Number.isFinite(distance)) radius = Math.max(radius, distance);
        }
      }
      created.jumpTo(camera);
      return radius > 0 ? { x: box.left + middle.x, y: box.top + middle.y, diameter: radius * 2 } : null;
    };

    return () => {
      clearTimeout(slow);
      mapGlobe.measure = null;
      current.current = null;
      setMap(null);
      created.remove();
    };
  }, []);

  useEffect(() => {
    if (map && map === current.current) showCountry(map, model);
  }, [map, model]);

  useEffect(() => {
    if (map && map === current.current) showLayer(map, model, layer);
  }, [map, model, layer]);

  useEffect(() => {
    if (map && map === current.current) showSelection(map, selectedId);
  }, [map, selectedId]);

  // The intro: take over from the dot globe where it is now, then keep spinning.
  useEffect(() => {
    if (!map || map !== current.current || !container.current) return;
    if (stage === 'home' || stage === 'leaving') return;
    if (stage !== 'globe') return;
    map.jumpTo(globeView(container.current));
    if (REDUCED_MOTION) return;

    let frame = 0, last = performance.now();
    const spin = (now: number) => {
      const { lng, lat } = map.getCenter();
      map.setCenter([lng - ((now - last) / 1000) * GLOBE_SPIN, lat]);
      last = now;
      frame = requestAnimationFrame(spin);
    };
    const stop = () => cancelAnimationFrame(frame);
    frame = requestAnimationFrame(spin);
    map.on('mousedown', stop);
    map.on('touchstart', stop);
    map.on('wheel', stop);
    return () => {
      stop();
      map.off('mousedown', stop);
      map.off('touchstart', stop);
      map.off('wheel', stop);
    };
  }, [map, model, stage]);

  // Fit the country or the selected state. The stats panel changes the map's
  // width, so this runs again when it opens or closes.
  useEffect(() => {
    if (!map || map !== current.current || stage !== 'map') return;
    map.resize();
    const fromGlobe = map.getZoom() < GLOBE_ZOOM;
    const duration = REDUCED_MOTION ? 0 : fromGlobe ? 2600 : fitted.current === map ? 900 : 0;
    fitted.current = map;
    if (selectedId == null) fitTo(map, model.data.states, { duration });
    else fitTo(map, model.regions[selectedId], { maxZoom: SELECTED_ZOOM, duration });
  }, [map, model, selectedId, stage, statsOpen]);

  return (
    <section id="mapwrap" aria-label="Map">
      <div id="map" ref={container} />
      {weightsOpen && <WeightsPanel />}
      {!map && (
        <div id="loading" role="status">
          {problem ? <div className="load-err"><b>Could not start the map.</b><br /><br />{problem}</div> : 'Loading Map…'}
        </div>
      )}
    </section>
  );
}
