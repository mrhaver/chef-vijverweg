// Mailtemplates voor Supabase Auth in de stijl van Recepkes, in de taal van de gebruiker.
// De app bewaart de taal in user_metadata.lang ('brabants' | 'zeeuws' | 'nl'); Supabase geeft die door als .Data.
// Onbekende of ontbrekende taal → Nederlands.
// Gebruik:  node supabase/mail/templates.mjs          → JSON met mailer_*-velden voor de Management API
//           node supabase/mail/templates.mjs <map>    → voorbeelden per taal als .html
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const GROEN = '#2f6b4f';
const ACHTERGROND = '#faf7f2';
const TEKST = '#2b2622';
const GRIJS = '#7a716a';
export const TALEN = ['nl', 'brabants', 'zeeuws'];

// Taal bepalen in Go-template; printf maakt er altijd een tekst van, ook als lang ontbreekt.
const TAAL = '{{ $lang := printf "%v" .Data.lang }}';
/** Tekst per taal → Go-template met if/else (voor Supabase), of direct één taal (voor voorbeelden). */
const goKies = (o) => `{{ if eq $lang "brabants" }}${o.brabants}{{ else if eq $lang "zeeuws" }}${o.zeeuws}{{ else }}${o.nl}{{ end }}`;

const p = (tekst) => `<p style="margin:0 0 12px;font-size:16px;line-height:1.6">${tekst}</p>`;
const knop = (tekst, k) => `
  <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 8px">
    <tr><td style="border-radius:12px;background:${GROEN}">
      <a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:14px 28px;font-weight:600;font-size:16px;color:#ffffff;text-decoration:none;border-radius:12px">${tekst}</a>
    </td></tr>
  </table>
  <p style="margin:16px 0 0;font-size:13px;line-height:1.5;color:${GRIJS}">${k({
    nl: 'Werkt de knop niet? Kopieer dan deze link in je browser:',
    brabants: 'Doet de knop het nie? Kopieer dan deze link in oew browser:',
    zeeuws: 'Doe de knop ’t nie? Kopieer dan deze link in je browser:',
  })}<br>
    <a href="{{ .ConfirmationURL }}" style="color:${GROEN};word-break:break-all">{{ .ConfirmationURL }}</a></p>`;

const layout = (titel, inhoud, voet, k) => `<!doctype html>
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
          <a href="{{ .SiteURL }}" style="color:${GRIJS}">Recepkes</a> · ${k({
            nl: 'recepten, weekmenu en boodschappen voor het hele huis',
            brabants: 'recepkes, weekmenu en boodschappen voor ’t hele huis',
            zeeuws: 'recepten, weekmenu en commissies voor ’t ’ele ’uus',
          })}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

/** De mails die de app echt verstuurt, met eigen opmaak per mail en per taal. */
const MAILS = {
  // Nieuw account: e-mailadres bevestigen
  confirmation: (k) => ({
    onderwerp: k({
      nl: 'Welkom bij Recepkes! Bevestig je e-mailadres',
      brabants: 'Welkom bij Recepkes! Bevestig efkes oew e-mailadres',
      zeeuws: 'Welkom bie Recepkes! Bevestig effen je e-mailadres',
    }),
    titel: k({ nl: 'Welkom bij Recepkes!', brabants: 'Welkom, kom d’r in!', zeeuws: 'Welkom, kom d’r mor in!' }),
    inhoud:
      p(k({
        nl: 'Fijn dat je er bent. Nog één stap: bevestig je e-mailadres, dan kun je inloggen.',
        brabants: 'Skon dat ge d’r bij zijt. Nog één ding: bevestig efkes oew e-mailadres, dan kunde inloggen.',
        zeeuws: 'Fijn da ge d’r bie zit. Nog één dingetje: bevestig effen je e-mailadres, dan kun je inloggen.',
      })) +
      `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 4px;font-size:15px;line-height:1.7">
        <tr><td style="padding-right:10px">📖</td><td>${k({ nl: 'Al je recepten bij elkaar', brabants: 'Al oew recepkes bij mekaar', zeeuws: 'Al je recepten bie mekaar' })}</td></tr>
        <tr><td style="padding-right:10px">🛒</td><td>${k({ nl: 'Eén boodschappenlijst voor het hele huis', brabants: 'Eén boodschappenlijst voor ’t hele huis', zeeuws: 'Eén commissielijst voor ’t ’ele ’uus' })}</td></tr>
        <tr><td style="padding-right:10px">👨‍🍳</td><td>${k({ nl: 'Chefke denkt mee over wat je eet', brabants: 'Chefke denkt mee over wa ge eet', zeeuws: 'Chefke peinst mee over wa ge eet' })}</td></tr>
      </table>` +
      knop(k({ nl: 'E-mailadres bevestigen', brabants: 'E-mailadres bevestigen', zeeuws: 'E-mailadres bevestigen' }), k),
    voet: k({
      nl: 'Je krijgt deze mail omdat er met dit adres een account is aangemaakt. Was jij dat niet? Dan kun je deze mail negeren.',
      brabants: 'Ge krijgt deze mail omdat er mee dit adres een account is aangemaakt. Waart gij da nie? Dan kunde deze mail gewoon negeren.',
      zeeuws: 'Ge kriegt deze mail omda d’r mee dit adres e account is aangemaakt. Was gie da nie? Dan kun je deze mail negeren.',
    }),
  }),

  // Wachtwoord vergeten
  recovery: (k) => ({
    onderwerp: k({
      nl: 'Nieuw wachtwoord voor Recepkes',
      brabants: 'Nieuw wachtwoord voor Recepkes',
      zeeuws: 'Nieuw wachtwoord voor Recepkes',
    }),
    titel: k({ nl: 'Nieuw wachtwoord kiezen', brabants: 'Nieuw wachtwoord kiezen', zeeuws: 'Nieuw wachtwoord kiezen' }),
    inhoud:
      p(k({
        nl: 'Je hebt gevraagd om een nieuw wachtwoord voor je Recepkes-account ({{ .Email }}). Klik op de knop om er een te kiezen.',
        brabants: 'Ge hebt gevraagd om een nieuw wachtwoord voor oew Recepkes-account ({{ .Email }}). Klik op de knop om er ene te kiezen.',
        zeeuws: 'Ge ’ei gevraagd om e nieuw wachtwoord voor je Recepkes-account ({{ .Email }}). Klik op de knop om d’r ’n te kiezen.',
      })) +
      p(`<span style="color:${GRIJS};font-size:14px">${k({
        nl: 'De link werkt één keer en is een uur geldig.',
        brabants: 'De link werkt één keer en is een uur geldig.',
        zeeuws: 'De link werkt één keer en is e uur geldig.',
      })}</span>`) +
      knop(k({ nl: 'Nieuw wachtwoord kiezen', brabants: 'Nieuw wachtwoord kiezen', zeeuws: 'Nieuw wachtwoord kiezen' }), k),
    voet: k({
      nl: 'Heb je dit niet zelf aangevraagd? Dan kun je deze mail negeren; je wachtwoord blijft hetzelfde.',
      brabants: 'Hedde gij dit nie zelf gevraagd? Dan kunde deze mail negeren; oew wachtwoord blijft hetzelfde.',
      zeeuws: '’Ei gie dit nie zelf gevraagd? Dan kun je deze mail negeren; je wachtwoord blieft ’etzelfde.',
    }),
  }),
};

/** Overige Supabase-mails: de app gebruikt ze (nog) niet; eenvoudig en Nederlands. */
const nl = (o) => o.nl;
const OVERIG = {
  magic_link: { onderwerp: 'Je inloglink voor Recepkes', titel: 'Inloggen bij Recepkes', tekst: 'Klik op de knop om in te loggen. De link werkt één keer en is een uur geldig.', knop: 'Inloggen' },
  email_change: { onderwerp: 'Bevestig je nieuwe e-mailadres', titel: 'Nieuw e-mailadres bevestigen', tekst: 'Je wilt het e-mailadres van je account wijzigen naar <strong>{{ .NewEmail }}</strong>. Klik op de knop om dat te bevestigen.', knop: 'Wijziging bevestigen' },
  invite: { onderwerp: 'Je bent uitgenodigd voor Recepkes', titel: 'Je bent uitgenodigd!', tekst: 'Je bent uitgenodigd voor Recepkes. Klik op de knop om je account aan te maken.', knop: 'Uitnodiging aannemen' },
};

export function authConfig() {
  const out = {};
  for (const [soort, maak] of Object.entries(MAILS)) {
    const m = maak(goKies);
    out[`mailer_subjects_${soort}`] = TAAL + m.onderwerp;
    out[`mailer_templates_${soort}_content`] = TAAL + layout(m.titel, m.inhoud, m.voet, goKies);
  }
  for (const [soort, m] of Object.entries(OVERIG)) {
    out[`mailer_subjects_${soort}`] = m.onderwerp;
    out[`mailer_templates_${soort}_content`] = layout(m.titel, p(m.tekst) + knop(m.knop, nl), 'Heb je dit niet zelf aangevraagd? Dan kun je deze mail negeren.', nl);
  }
  out.mailer_subjects_reauthentication = 'Je bevestigingscode voor Recepkes';
  out.mailer_templates_reauthentication_content = layout('Bevestigingscode',
    p('Gebruik deze code om de wijziging in je account te bevestigen:') +
      `<p style="margin:20px 0;font-size:30px;font-weight:700;letter-spacing:6px;color:${GROEN}">{{ .Token }}</p>`,
    'Heb je dit niet zelf aangevraagd? Dan kun je deze mail negeren.', nl);
  return out;
}

/** Voorbeeld van één mail in één taal (zonder Go-template), voor het bekijken. */
export function voorbeeld(soort, taal) {
  const k = (o) => o[taal];
  const m = MAILS[soort](k);
  return { onderwerp: m.onderwerp, html: layout(m.titel, m.inhoud, m.voet, k) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const map = process.argv[2];
  if (map) {
    mkdirSync(map, { recursive: true });
    for (const soort of Object.keys(MAILS)) for (const taal of TALEN) writeFileSync(join(map, `${soort}-${taal}.html`), voorbeeld(soort, taal).html);
    console.log(`Voorbeelden in ${map}`);
  } else {
    process.stdout.write(JSON.stringify(authConfig()));
  }
}
