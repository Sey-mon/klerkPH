import type { ReactNode } from 'react';

interface SectionHeaderProps {
  step?: string;
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
  id?: string;
  divided?: boolean;
}

/**
 * Consistent editorial topic header enforcing visual breathing room and
 * clear topic transitions across all KlerkPH pages.
 */
export function SectionHeader({
  step,
  eyebrow,
  title,
  description,
  action,
  id,
  divided = true
}: SectionHeaderProps) {
  return (
    <div
      className={`flex flex-wrap items-end justify-between gap-4 ${
        divided ? 'border-t border-line pt-10' : ''
      }`}
    >
      <div className="max-w-2xl space-y-1.5">
        <div className="flex items-center gap-2">
          {step ? (
            <span className="inline-flex items-center rounded-md bg-brand/10 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-brand">
              {step}
            </span>
          ) : null}
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-subtle">
            {eyebrow}
          </span>
        </div>
        <h2 id={id} className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
          {title}
        </h2>
        {description ? (
          <p className="text-sm leading-relaxed text-subtle">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
