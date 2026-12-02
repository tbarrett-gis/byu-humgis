/* The round "!" data review buttons and their notes, from src/config/data-flags.ts.
   Red = a value looks wrong. Orange = something to confirm or decide. */

import { useEffect, useLayoutEffect, useRef } from 'react';
import { FLAGS } from '../config/data-flags';
import { useAtlas } from '../state/atlas';
import type { DataFlag, FlagLevel, ReadyIndicator } from '../types';

export const FLAGS_ON = new URLSearchParams(window.location.search).get('flags') !== 'off';
const LEVELS: FlagLevel[] = ['error', 'suggestion'];

function flagsFor(countryId: string, field: string, level: FlagLevel): DataFlag[] {
  return (FLAGS[countryId] ?? []).filter((f) => f.level === level && f.fields.includes(field));
}

/** At most one red and one orange button per variable; each lists all its notes. */
export function Flags({ variable }: { variable: ReadyIndicator }) {
  const { model, setOpenFlag } = useAtlas();
  if (!FLAGS_ON) return null;

  return LEVELS.filter((level) => flagsFor(model.country.id, variable.field, level).length).map((level) => {
    const show = (button: HTMLElement) => setOpenFlag({ button, field: variable.field, level });
    const hide = () => setOpenFlag(null);
    return (
      <button key={level} type="button" className={`flag flag-${level}`} aria-describedby="flag-tip"
        aria-label={`${level === 'error' ? 'Possible Data Error' : 'Data Suggestion'}: ${variable.label}`}
        onMouseEnter={(e) => show(e.currentTarget)} onMouseLeave={hide}
        onFocus={(e) => show(e.currentTarget)} onBlur={hide}
        onClick={(e) => {
          e.stopPropagation(); // don't map the variable too
          show(e.currentTarget);
        }}>
        !
      </button>
    );
  });
}

/** The open note. There's only one, outside the drawer so scrolling can't cut it off. */
export function FlagNote() {
  const { model, openFlag, setOpenFlag } = useAtlas();
  const note = useRef<HTMLDivElement>(null);

  // Put it below the button, or above if there's no room. It follows the button
  // when the drawer scrolls, such as when Tab moves to a flag that's off screen.
  useLayoutEffect(() => {
    const el = note.current;
    if (!el || !openFlag) return;
    const place = () => {
      const button = openFlag.button.getBoundingClientRect(), gap = 8;
      const left = Math.min(button.left, window.innerWidth - el.offsetWidth - gap);
      let top = button.bottom + gap;
      if (top + el.offsetHeight > window.innerHeight - gap) top = button.top - el.offsetHeight - gap;
      el.style.left = `${Math.max(gap, left)}px`;
      el.style.top = `${Math.max(gap, top)}px`;
    };
    place();
    document.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      document.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [openFlag]);

  // A click anywhere else closes it.
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!(e.target instanceof Element && e.target.closest('.flag'))) setOpenFlag(null);
    };
    document.addEventListener('click', close, true);
    return () => document.removeEventListener('click', close, true);
  }, [setOpenFlag]);

  return (
    <div id="flag-tip" ref={note} role="tooltip" hidden={!openFlag}
      className={openFlag ? `flag-tip-${openFlag.level}` : undefined}>
      {openFlag && (
        <>
          <div className="flag-kind">
            {openFlag.level === 'error' ? 'Possible Data Error' : 'To Confirm or Decide'}
            {' · '}<code>{openFlag.field}</code>
          </div>
          {flagsFor(model.country.id, openFlag.field, openFlag.level).map((f) => (
            <div key={f.title}><b>{f.title}</b><p>{f.detail}</p></div>
          ))}
        </>
      )}
    </div>
  );
}
