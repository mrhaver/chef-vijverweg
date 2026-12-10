import { Link, Navigate, useParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { clearPendingInvite, savePendingInvite } from '../lib/invite';
import { t } from '../i18n';

/** Landingsplek van een uitnodigingslink (#/meedoen/<code>). */
export default function JoinInvite() {
  const { code } = useParams();
  const { loading, session, household } = useAuth();
  if (code) savePendingInvite(code);
  if (loading) return <main className="page center">{t('Laden…')}</main>;
  if (session && household) {
    clearPendingInvite();
    if (household.invite_code === code?.toUpperCase()) return <Navigate to="/recepten" replace />;
    return (
      <main className="page narrow center stack">
        <h1>{t('Uitnodiging')}</h1>
        <p>{t('Je zit al in het huishouden "{name}". Je kunt maar bij één huishouden tegelijk horen.', { name: household.name })}</p>
        <Link className="button primary" to="/recepten">{t('Naar Recepkes')}</Link>
      </main>
    );
  }
  // Nog niet ingelogd of nog geen huishouden: inloggen/aanmelden en daarna aanschuiven met de onthouden code
  return <Navigate to="/" replace />;
}
