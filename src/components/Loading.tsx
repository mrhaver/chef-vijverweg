import { t } from '../i18n';

/** Laadscherm bij het opstarten: het logo met een rammelend deksel en dampwolkjes. */
export function LoadingScreen() {
  const cloth = [];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 8; c++)
      cloth.push(<rect key={`${r}-${c}`} x={c * 64} y={352 + r * 64} width="64" height="64" fill={(r + c) % 2 ? '#faf7f2' : '#c8102e'} />);
  return (
    <main className="page center loading-screen" aria-busy="true">
      <svg className="loading-logo" viewBox="0 0 512 512" aria-hidden="true">
        <defs><clipPath id="loading-clip"><rect width="512" height="512" rx="112" /></clipPath></defs>
        <g clipPath="url(#loading-clip)">
          <rect width="512" height="512" fill="#2f6b4f" />
          {cloth}
          <circle className="puff" cx="200" cy="170" r="22" fill="#fff" style={{ '--dx': '-30px' } as React.CSSProperties} />
          <circle className="puff" cx="312" cy="170" r="22" fill="#fff" style={{ '--dx': '30px' } as React.CSSProperties} />
          <ellipse cx="256" cy="380" rx="150" ry="16" fill="#000" opacity=".18" />
          <rect x="84" y="222" width="72" height="28" rx="14" fill="#faf7f2" />
          <rect x="356" y="222" width="72" height="28" rx="14" fill="#faf7f2" />
          <path d="M128 206h256v104c0 40-32 68-72 68H200c-40 0-72-28-72-68z" fill="#faf7f2" />
          <rect x="128" y="246" width="256" height="24" fill="#c8102e" />
          <g className="lid">
            <rect x="112" y="186" width="288" height="28" rx="14" fill="#faf7f2" />
            <rect x="230" y="166" width="52" height="24" rx="10" fill="#faf7f2" />
          </g>
        </g>
      </svg>
      <p className="muted">{t('Laden…')}</p>
    </main>
  );
}

/** Tekstregel als skeleton; width bv. '60%' */
export function SkLine({ width, className = '' }: { width?: string; className?: string }) {
  return <span className={`sk-line ${className}`} style={width ? { width } : undefined} />;
}

const titleWidths = ['72%', '55%', '80%', '62%', '48%'];

/** Receptenoverzicht: kaartjes met plaatje, titel en een regel met personen/tijd/tags. */
export function RecipeListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <ul className="recipe-list" aria-label={t('Laden…')} aria-busy="true">
      {titleWidths.slice(0, count).map((w, k) => (
        <li key={k} className="recipe-card skeleton" style={{ animationDelay: `${k * 60}ms` }}>
          <div className="thumb" />
          <div>
            <SkLine width={w} className="title" />
            <SkLine width={k % 2 ? '35%' : '45%'} className="short" />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Lijst in groepen (boodschappen, ingrediënten): kopje met een paar regels. */
export function GroupedListSkeleton() {
  const groups = [['65%', '40%', '55%'], ['50%', '70%']];
  return (
    <div className="skeleton" aria-label={t('Laden…')} aria-busy="true">
      {groups.map((rows, g) => (
        <section key={g}>
          <SkLine width="28%" className="heading" />
          <ul className="list">
            {rows.map((w, k) => (
              <li key={k} className="sk-row"><span className="sk-dot" /><SkLine width={w} /></li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Receptpagina: titel, korte regel, ingrediënten en bereiding. */
export function RecipeDetailSkeleton() {
  return (
    <main className="page skeleton" aria-label={t('Laden…')} aria-busy="true">
      <SkLine width="30%" className="short" />
      <SkLine width="75%" className="h1" />
      <SkLine width="45%" className="short" />
      <section className="card">
        <SkLine width="40%" className="h2" />
        {['60%', '45%', '70%', '50%'].map((w, k) => <SkLine key={k} width={w} />)}
      </section>
      <section className="card">
        <SkLine width="35%" className="h2" />
        {['95%', '88%', '92%', '60%'].map((w, k) => <SkLine key={k} width={w} />)}
      </section>
    </main>
  );
}
