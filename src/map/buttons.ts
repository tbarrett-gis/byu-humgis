/* Extra map buttons, styled like the zoom buttons: weighting model and help. */

import type { IControl } from 'maplibre-gl';

interface MapButton {
  label: string;
  /** SVG markup. Fixed strings only, never data. */
  icon: string;
  onClick: (button: HTMLButtonElement) => void;
}

export class ButtonsControl implements IControl {
  private el: HTMLDivElement | null = null;
  constructor(private readonly buttons: MapButton[]) {}

  onAdd() {
    const el = document.createElement('div');
    el.className = 'maplibregl-ctrl maplibregl-ctrl-group';
    for (const b of this.buttons) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'atlas-ctrl';
      button.title = b.label;
      button.setAttribute('aria-label', b.label);
      button.innerHTML = b.icon;
      button.addEventListener('click', () => b.onClick(button));
      el.append(button);
    }
    this.el = el;
    return el;
  }

  onRemove() {
    this.el?.remove();
    this.el = null;
  }
}

const SVG = 'width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#333" stroke-width="1.8" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

export const GEAR_ICON = `<svg ${SVG}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;

export const HELP_ICON = `<svg ${SVG}><circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.5-2.7 4"/><circle cx="12" cy="17.4" r=".6" fill="#333"/></svg>`;
