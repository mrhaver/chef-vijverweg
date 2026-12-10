import { useId, useState, type KeyboardEvent } from 'react';
import { X } from 'lucide-react';
import { t } from '../i18n';

interface Props {
  value: string[];
  onChange: (tags: string[]) => void;
  suggestions: string[];
  placeholder?: string;
}

/** Labels als pills. Enter of komma voegt toe, kruisje (of backspace in leeg veld) haalt weg. */
export default function TagInput({ value, onChange, suggestions, placeholder }: Props) {
  const [text, setText] = useState('');
  const listId = useId();

  function add(raw: string) {
    const tag = raw.trim().toLowerCase().replace(/,$/, '');
    if (tag && !value.includes(tag)) onChange([...value, tag]);
    setText('');
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add(text);
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1));
    }
  }

  const open = suggestions.filter((s) => !value.includes(s));

  return (
    <div className="tag-input">
      {value.map((tag) => (
        <span key={tag} className="pill">
          {tag}
          <button type="button" aria-label={t('{name} verwijderen', { name: tag })} onClick={() => onChange(value.filter((x) => x !== tag))}>
            <X size={14} />
          </button>
        </span>
      ))}
      <input
        list={listId}
        value={text}
        placeholder={value.length ? '' : placeholder}
        enterKeyHint="enter"
        onChange={(e) => {
          const v = e.target.value;
          // Gekozen uit de suggestielijst: direct als pill toevoegen
          if (open.includes(v.trim().toLowerCase()) && v.length - text.length > 1) add(v);
          else if (v.endsWith(',')) add(v);
          else setText(v);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => text.trim() && add(text)}
      />
      <datalist id={listId}>
        {open.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </div>
  );
}
