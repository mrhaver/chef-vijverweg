# Rollbacks

Per migratie in `../migrations` staat hier (waar mogelijk) een script met dezelfde naam dat de wijziging ongedaan maakt.

Gebruik ze via GitHub: **Actions → Rollback → Run workflow**. De workflow zet het script als nieuwe migratie
in `migrations/` (zodat de geschiedenis klopt), maakt eerst een versleutelde back-up en voert het dan uit.

Voor `20261209190000_basis` is er bewust geen rollback: dat zou alle recepten verwijderen.
Gebruik daarvoor de back-up.

Nieuwe migratie toevoegen? Schrijf er meteen een rollback bij met dezelfde bestandsnaam.
