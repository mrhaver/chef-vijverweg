import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

const OPSLAG = 'recepkes-kaarten';

function lees(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(OPSLAG) ?? '{}');
  } catch {
    return {};
  }
}

/** Kaart die je kunt in- en uitklappen; de app onthoudt per kaart (id) hoe je hem achterliet. */
export function Kaart({ id, titel, extra, standaardOpen = false, children }: {
  id: string;
  titel: ReactNode;
  /** Korte samenvatting rechts in de kop, bv. de gekozen taal */
  extra?: ReactNode;
  standaardOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState<boolean>(() => lees()[id] ?? standaardOpen);
  return (
    <details
      className="card fold"
      open={open}
      onToggle={(e) => {
        const nu = e.currentTarget.open;
        if (nu === open) return;
        setOpen(nu);
        try {
          localStorage.setItem(OPSLAG, JSON.stringify({ ...lees(), [id]: nu }));
        } catch {
          /* geen opslag: dan alleen voor nu */
        }
      }}
    >
      <summary className="fold-head">
        <span className="fold-title">{titel}</span>
        {extra != null && <span className="fold-extra muted small">{extra}</span>}
        <ChevronDown size={18} className="fold-chevron muted" aria-hidden />
      </summary>
      <div className="stack fold-body">{children}</div>
    </details>
  );
}
