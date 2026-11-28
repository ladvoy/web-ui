import type { ReactNode } from "react";

export function EmptyState({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <svg viewBox="0 0 72 72" width="72" height="72" aria-hidden="true">
        <circle cx="36" cy="36" r="22" fill="none" stroke="#104F91" strokeWidth="4" />
        <circle cx="28" cy="30" r="4" fill="#104F91" />
        <circle cx="36" cy="26" r="4.5" fill="#238CE0" />
        <circle cx="44" cy="30" r="4" fill="#D4DCE6" />
      </svg>
      <div>
        <strong>{title}</strong>
        {action ? <p>{action}</p> : null}
      </div>
    </div>
  );
}
