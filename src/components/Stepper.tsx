import { Minus, Plus } from 'lucide-react';

/** Compacte +/− voor aantal personen */
export default function Stepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="stepper" aria-label="Aantal personen">
      <button type="button" aria-label="Minder personen" onClick={() => onChange(Math.max(1, value - 1))}>
        <Minus size={16} />
      </button>
      <span>{value} pers.</span>
      <button type="button" aria-label="Meer personen" onClick={() => onChange(value + 1)}>
        <Plus size={16} />
      </button>
    </div>
  );
}
