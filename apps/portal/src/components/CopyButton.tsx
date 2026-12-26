'use client';

import { useRef, useState } from 'react';
import { Check, Copy, AlertCircle } from 'lucide-react';

interface CopyButtonProps {
  value: string;
  label: string;
  compact?: boolean;
}

let lastAnnouncedCopyMsg = '';

/**
 * Accessible copy button following modern-web-guidance `copy-button`:
 * - `type="button"`, min 28x28px hit target, never disabled while showing feedback.
 * - Live `role="status"` bubble sits OUTSIDE the button and toggles via `opacity`.
 * - Appends `\u00A0` on repeated messages so VoiceOver re-announces reliably.
 */
export function CopyButton({ value, label, compact = true }: CopyButtonProps) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [statusMsg, setStatusMsg] = useState('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleCopy = async () => {
    if (!value) return;
    if (timerRef.current) clearTimeout(timerRef.current);

    let ok = false;
    try {
      await navigator.clipboard.writeText(value);
      ok = true;
    } catch {
      ok = false;
    }

    let message = ok ? 'Copied' : 'Copy failed';
    if (message === lastAnnouncedCopyMsg) message += '\u00A0';
    lastAnnouncedCopyMsg = message;

    setState(ok ? 'copied' : 'failed');
    setStatusMsg('');
    requestAnimationFrame(() => setStatusMsg(message));

    timerRef.current = setTimeout(() => {
      setState('idle');
      setStatusMsg('');
    }, 2000);
  };

  return (
    <span className="klerk-copy-wrap">
      <button
        type="button"
        onClick={() => void handleCopy()}
        aria-label={label}
        data-copied={state === 'copied' ? '' : undefined}
        data-failed={state === 'failed' ? '' : undefined}
        className={`klerk-copy-btn inline-flex cursor-pointer items-center justify-center gap-1 rounded-md border border-line bg-surface text-subtle transition-colors hover:border-brand/40 hover:bg-muted hover:text-ink ${
          compact ? 'px-1.5 py-1' : 'px-2.5 py-1.5 text-xs font-medium'
        }`}
      >
        {state === 'copied' ? (
          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        ) : state === 'failed' ? (
          <AlertCircle className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {!compact ? <span>{state === 'copied' ? 'Copied' : 'Copy'}</span> : null}
      </button>
      <span className="klerk-copy-tip" role="status">
        {statusMsg}
      </span>
    </span>
  );
}
