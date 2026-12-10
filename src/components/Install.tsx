import { useState } from 'react';
import { EllipsisVertical, Share, Smartphone, SquarePlus, X } from 'lucide-react';
import { installSnoozed, isIOS, platform, snoozeInstall, useInstall, type InstallHow } from '../lib/install';
import { t } from '../i18n';

/** Knop "Zet op je beginscherm": installeert direct (Android) of legt uit hoe het moet (iPhone). */
export function InstallButton({ className = 'primary', onDone }: { className?: string; onDone?: () => void }) {
  const { how, promptInstall } = useInstall();
  const [help, setHelp] = useState<InstallHow | null>(null);
  if (!how) return null;
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={async () => {
          if (how === 'prompt' && (await promptInstall())) return onDone?.();
          setHelp(how);
        }}
      >
        <Smartphone size={18} /> {platform() === 'desktop' ? t('Installeer als app') : t('Zet op je beginscherm')}
      </button>
      {help && <InstallHelp how={help} onClose={() => setHelp(null)} />}
    </>
  );
}

function InstallHelp({ how, onClose }: { how: InstallHow; onClose: () => void }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={t('Op je beginscherm zetten')} onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h2>{t('Op je beginscherm zetten')}</h2>
          <button className="icon" onClick={onClose} aria-label={t('Sluiten')}><X size={20} /></button>
        </div>
        {how === 'inapp' ? (
          <ol className="install-steps">
            <li>{t('Je zit nu in de browser van een andere app (bv. Instagram). Daar lukt het niet.')}</li>
            <li>{isIOS() ? t('Tik op de drie puntjes en kies "Openen in Safari".') : t('Tik op de drie puntjes en kies "Openen in Chrome".')}</li>
            <li>{t('Tik daar op "Zet op je beginscherm".')}</li>
          </ol>
        ) : how === 'ios' ? (
          <ol className="install-steps">
            <li>{t('Tik onderin (of bovenin) op het deel-icoon')} <Share size={18} className="inline-icon" /></li>
            <li>{t('Scroll omlaag en kies "Zet op beginscherm"')} <SquarePlus size={18} className="inline-icon" /></li>
            <li>{t('Tik rechtsboven op "Voeg toe". Open Recepkes voortaan via het icoon.')}</li>
          </ol>
        ) : (
          <ol className="install-steps">
            <li>{t('Tik rechtsboven op het menu')} <EllipsisVertical size={18} className="inline-icon" /></li>
            <li>{t('Kies "App installeren" of "Toevoegen aan startscherm"')}</li>
            <li>{t('Open Recepkes voortaan via het icoon.')}</li>
          </ol>
        )}
        <button className="primary" onClick={onClose}>{t('Begrepen')}</button>
      </div>
    </div>
  );
}

/** Melding in de app zolang Recepkes nog niet op het beginscherm staat; "Later" verbergt hem een paar dagen. */
export function InstallBanner() {
  const { how } = useInstall();
  const [hidden, setHidden] = useState(installSnoozed);
  if (!how || hidden) return null;
  const later = () => {
    snoozeInstall();
    setHidden(true);
  };
  return (
    <div className="install-banner">
      <img src="icon.svg" alt="" width={40} height={40} />
      <div className="grow">
        <strong>{t('Recepkes als app')}</strong>
        <span className="muted small">{t('Zet hem op je beginscherm, dan heb je hem altijd bij de hand.')}</span>
      </div>
      <div className="install-banner-actions">
        <InstallButton className="primary small-btn" onDone={later} />
        <button className="link small" onClick={later}>{t('Later')}</button>
      </div>
    </div>
  );
}
