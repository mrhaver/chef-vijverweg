import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown, ChevronUp, Plus, X } from 'lucide-react';
import { t } from '../i18n';

interface Props {
  value: string[];
  onChange: (steps: string[]) => void;
}

/** Bereidingsstappen: Enter = naar volgende stap (of nieuwe), pijltjes = verplaatsen. */
export default function StepsEditor({ value, onChange }: Props) {
  // Stabiele sleutels zodat tekstvelden niet door elkaar raken bij verplaatsen
  const keys = useRef<number[]>(value.map((_, i) => i));
  const nextKey = useRef(value.length);
  while (keys.current.length < value.length) keys.current.push(nextKey.current++);
  keys.current.length = value.length;

  const refs = useRef(new Map<number, HTMLTextAreaElement>());
  const [focusKey, setFocusKey] = useState<number | null>(null);
  const [moved, setMoved] = useState<number | null>(null);

  // FLIP-animatie: posities vóór het verplaatsen onthouden en na het renderen soepel laten bewegen
  const rows = useRef(new Map<number, HTMLDivElement>());
  const before = useRef<Map<number, number> | null>(null);
  useLayoutEffect(() => {
    if (!before.current) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    rows.current.forEach((el, k) => {
      const old = before.current!.get(k);
      const dy = old == null ? 0 : old - el.getBoundingClientRect().top;
      if (dy && !reduce) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.22,1,.36,1)' });
    });
    before.current = null;
  });

  useEffect(() => {
    if (focusKey == null) return;
    const el = refs.current.get(focusKey);
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    setFocusKey(null);
  }, [focusKey, value]);

  function update(i: number, text: string) {
    const s = [...value];
    s[i] = text;
    onChange(s);
  }

  function insertAfter(i: number) {
    const k = nextKey.current++;
    keys.current.splice(i + 1, 0, k);
    const s = [...value];
    s.splice(i + 1, 0, '');
    onChange(s);
    setFocusKey(k);
  }

  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= value.length) return;
    const s = [...value];
    [s[i], s[j]] = [s[j], s[i]];
    before.current = new Map([...rows.current].map(([key, el]) => [key, el.getBoundingClientRect().top]));
    const k = keys.current;
    [k[i], k[j]] = [k[j], k[i]];
    setMoved(k[j]);
    setTimeout(() => setMoved((m) => (m === k[j] ? null : m)), 700);
    onChange(s);
  }

  function remove(i: number) {
    keys.current.splice(i, 1);
    onChange(value.filter((_, j) => j !== i));
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>, i: number) {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    if (i < value.length - 1) setFocusKey(keys.current[i + 1]);
    else insertAfter(i);
  }

  return (
    <div className="steps-editor">
      {value.map((s, i) => {
        const k = keys.current[i];
        return (
          <div
            key={k}
            className={`step-row ${moved === k ? 'moved' : ''}`}
            ref={(el) => {
              if (el) rows.current.set(k, el);
              else rows.current.delete(k);
            }}
          >
            <div className="step-side">
              <span className="step-nr">{i + 1}</span>
              <button type="button" className="icon sm" aria-label={t('Stap omhoog')} disabled={i === 0} onClick={() => move(i, -1)}>
                <ChevronUp size={18} />
              </button>
              <button type="button" className="icon sm" aria-label={t('Stap omlaag')} disabled={i === value.length - 1} onClick={() => move(i, 1)}>
                <ChevronDown size={18} />
              </button>
            </div>
            <textarea
              ref={(el) => {
                if (el) refs.current.set(k, el);
                else refs.current.delete(k);
              }}
              className="grow"
              rows={3}
              value={s}
              enterKeyHint="next"
              placeholder={i === 0 ? t('Beschrijf de eerste stap…') : ''}
              onChange={(e) => update(i, e.target.value)}
              onKeyDown={(e) => onKeyDown(e, i)}
            />
            <div className="step-side">
              <button type="button" className="icon sm" aria-label={t('Stap verwijderen')} onClick={() => remove(i)}>
                <X size={18} />
              </button>
              <button type="button" className="icon sm" aria-label={t('Stap hierna invoegen')} onClick={() => insertAfter(i)}>
                <Plus size={18} />
              </button>
            </div>
          </div>
        );
      })}
      <button type="button" onClick={() => insertAfter(value.length - 1)}>
        <Plus size={18} /> {t('Stap')}
      </button>
      <p className="muted small">{t('Enter gaat naar de volgende stap. Shift+Enter voor een nieuwe regel.')}</p>
    </div>
  );
}
