// Mailtemplates voor Supabase Auth (bevestigen, wachtwoord vergeten, enz.) in de stijl van Recepkes.
// Gebruik:  node supabase/mail/templates.mjs            → JSON met mailer_*-velden voor de Management API
//           node supabase/mail/templates.mjs <map>      → losse .html-bestanden om te bekijken
// Supabase vult {{ .ConfirmationURL }}, {{ .Token }}, {{ .Email }}, {{ .NewEmail }} en {{ .SiteURL }} zelf in.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const GROEN = '#2f6b4f';
const ACHTERGROND = '#faf7f2';
const TEKST = '#2b2622';
const GRIJS = '#7a716a';

const knop = (tekst) => `
  <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 8px">
    <tr><td style="border-radius:12px;background:${GROEN}">
      <a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:14px 28px;font-weight:600;font-size:16px;color:#ffffff;text-decoration:none;border-radius:12px">${tekst}</a>
    </td></tr>
  </table>
  <p style="margin:16px 0 0;font-size:13px;line-height:1.5;color:${GRIJS}">Werkt de knop niet? Kopieer dan deze link in je browser:<br>
    <a href="{{ .ConfirmationURL }}" style="color:${GROEN};word-break:break-all">{{ .ConfirmationURL }}</a></p>`;

const layout = (titel, inhoud, voet) => `<!doctype html>
<html lang="nl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titel}</title></head>
<body style="margin:0;padding:0;background:${ACHTERGROND};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${TEKST}">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${ACHTERGROND}">
    <tr><td align="center" style="padding:32px 16px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
        <tr><td align="center" style="padding-bottom:20px">
          <img src="{{ .SiteURL }}/icon-192.png" width="64" height="64" alt="Recepkes" style="display:block;border:0;border-radius:16px">
        </td></tr>
        <tr><td style="background:#ffffff;border:1px solid #ece6dc;border-radius:20px;padding:32px 28px">
          <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:${TEKST}">${titel}</h1>
          ${inhoud}
        </td></tr>
        <tr><td align="center" style="padding:20px 12px 0;font-size:12px;line-height:1.5;color:${GRIJS}">
          ${voet}<br>
          <a href="{{ .SiteURL }}" style="color:${GRIJS}">Recepkes</a> · recepten, weekmenu en boodschappen voor het hele huis
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

const p = (tekst) => `<p style="margin:0 0 12px;font-size:16px;line-height:1.6">${tekst}</p>`;
const NIET_GEVRAAGD = 'Heb je dit niet zelf aangevraagd? Dan kun je deze mail negeren.';

export const templates = {
  confirmation: {
    onderwerp: 'Bevestig je e-mailadres voor Recepkes',
    titel: 'Welkom bij Recepkes!',
    inhoud: p('Fijn dat je er bent. Bevestig je e-mailadres, dan kun je meteen inloggen en recepten, het weekmenu en de boodschappenlijst delen met je huishouden.') + knop('E-mailadres bevestigen'),
    voet: 'Je krijgt deze mail omdat iemand met dit adres een account heeft aangemaakt. ' + NIET_GEVRAAGD,
  },
  recovery: {
    onderwerp: 'Nieuw wachtwoord voor Recepkes',
    titel: 'Nieuw wachtwoord kiezen',
    inhoud: p('Je hebt gevraagd om een nieuw wachtwoord voor je Recepkes-account ({{ .Email }}). Klik op de knop om er een te kiezen. De link werkt één keer en is een uur geldig.') + knop('Nieuw wachtwoord kiezen'),
    voet: NIET_GEVRAAGD + ' Je wachtwoord blijft dan gewoon hetzelfde.',
  },
  magic_link: {
    onderwerp: 'Je inloglink voor Recepkes',
    titel: 'Inloggen bij Recepkes',
    inhoud: p('Klik op de knop om in te loggen. De link werkt één keer en is een uur geldig.') + knop('Inloggen'),
    voet: NIET_GEVRAAGD,
  },
  email_change: {
    onderwerp: 'Bevestig je nieuwe e-mailadres',
    titel: 'Nieuw e-mailadres bevestigen',
    inhoud: p('Je wilt het e-mailadres van je Recepkes-account wijzigen van {{ .Email }} naar <strong>{{ .NewEmail }}</strong>. Klik op de knop om dat te bevestigen.') + knop('Wijziging bevestigen'),
    voet: NIET_GEVRAAGD + ' Je account blijft dan op het oude adres.',
  },
  invite: {
    onderwerp: 'Je bent uitgenodigd voor Recepkes',
    titel: 'Je bent uitgenodigd!',
    inhoud: p('Je bent uitgenodigd om Recepkes te gebruiken: een app voor recepten, het weekmenu en de boodschappenlijst, samen met je huishouden. Klik op de knop om je account aan te maken.') + knop('Uitnodiging aannemen'),
    voet: 'Ken je de afzender niet? Dan kun je deze mail negeren.',
  },
  reauthentication: {
    onderwerp: 'Je bevestigingscode voor Recepkes',
    titel: 'Bevestigingscode',
    inhoud: p('Gebruik deze code om de wijziging in je account te bevestigen:') +
      `<p style="margin:20px 0;font-size:30px;font-weight:700;letter-spacing:6px;color:${GROEN}">{{ .Token }}</p>`,
    voet: NIET_GEVRAAGD,
  },
};

export function authConfig() {
  const out = {};
  for (const [soort, m] of Object.entries(templates)) {
    out[`mailer_subjects_${soort}`] = m.onderwerp;
    out[`mailer_templates_${soort}_content`] = layout(m.titel, m.inhoud, m.voet);
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const map = process.argv[2];
  if (map) {
    mkdirSync(map, { recursive: true });
    for (const [soort, m] of Object.entries(templates)) writeFileSync(join(map, `${soort}.html`), layout(m.titel, m.inhoud, m.voet));
    console.log(`Voorbeelden in ${map}`);
  } else {
    process.stdout.write(JSON.stringify(authConfig()));
  }
}
