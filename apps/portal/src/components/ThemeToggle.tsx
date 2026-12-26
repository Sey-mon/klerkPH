'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

type SchemeOverride = 'light' | 'dark' | null;

function readStoredScheme(): SchemeOverride {
  try {
    const val = window.localStorage.getItem('color-scheme');
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}

function getSystemScheme(): 'light' | 'dark' {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyMetaScheme(override: SchemeOverride): void {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', override ?? 'light dark');
  }
}

/**
 * Two-state color scheme toggle following modern-web-guidance `dark-mode-toggle`:
 * - Defaults to `light dark` (OS preference).
 * - Stores literal override only when diverging from current OS scheme; removes storage
 *   entry when toggling back to match OS scheme so system auto-switching keeps working.
 * - Syncs across tabs via `storage` event without stripping stored value on OS change.
 */
export function ThemeToggle() {
  const [rendered, setRendered] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const sync = () => {
      const stored = readStoredScheme();
      applyMetaScheme(stored);
      setRendered(stored ?? getSystemScheme());
    };
    sync();

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === 'color-scheme') sync();
    };
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = () => {
      const stored = readStoredScheme();
      if (!stored) setRendered(getSystemScheme());
    };

    window.addEventListener('storage', onStorage);
    mql.addEventListener('change', onSystemChange);
    return () => {
      window.removeEventListener('storage', onStorage);
      mql.removeEventListener('change', onSystemChange);
    };
  }, []);

  const handleToggle = () => {
    const target: 'light' | 'dark' = rendered === 'dark' ? 'light' : 'dark';
    const system = getSystemScheme();
    const nextOverride: SchemeOverride = target === system ? null : target;

    try {
      if (nextOverride) {
        window.localStorage.setItem('color-scheme', nextOverride);
      } else {
        window.localStorage.removeItem('color-scheme');
      }
    } catch {
      // Still apply even when storage is blocked
    }

    applyMetaScheme(nextOverride);
    setRendered(target);
  };

  const nextLabel = rendered === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={nextLabel}
      title={nextLabel}
      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-line bg-elevated text-ink transition-colors hover:bg-muted"
    >
      {rendered === 'dark' ? (
        <Sun className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}
