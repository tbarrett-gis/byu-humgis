/* A large area that opens and closes a section by click, Enter or Space. */

import type { ReactNode } from 'react';

interface Props {
  className: string;
  open: boolean;
  onToggle: () => void;
  title?: string;
  /** The id of what it opens, when that's somewhere else on the page. */
  controls?: string;
  children: ReactNode;
}

export function Toggle({ className, open, onToggle, title, controls, children }: Props) {
  return (
    <div className={className} role="button" tabIndex={0} aria-expanded={open} title={title}
      aria-controls={open ? controls : undefined}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.currentTarget.click();
      }}>
      {children}
    </div>
  );
}
