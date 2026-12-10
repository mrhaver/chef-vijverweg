import { Minus, Plus, Users } from 'lucide-react';
import { t } from '../i18n';

/** Compacte personen-kiezer als één afgeronde pil: [ − | 👥 4 | + ] */
export default function Stepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="stepper" role="group" aria-label={t('Aantal personen')}>
      <button type="button" aria-label={t('Minder personen')} disabled={value <= 1} onClick={() => onChange(Math.max(1, value - 1))}>
        <Minus size={16} strokeWidth={2.5} />
      </button>
      <span aria-live="polite">
        <Users size={15} aria-hidden />
        {value}
      </span>
      <button type="button" aria-label={t('Meer personen')} onClick={() => onChange(value + 1)}>
        <Plus size={16} strokeWidth={2.5} />
      </button>
    </div>
  );
}
