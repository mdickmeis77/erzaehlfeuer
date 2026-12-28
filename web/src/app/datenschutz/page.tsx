export const metadata = { title: "Datenschutz – Erzählfeuer" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="h2 mb-1">{title}</h2>
      {children}
    </section>
  );
}

// Entwurf in einfacher Sprache. Vor dem öffentlichen Start rechtlich prüfen lassen und Platzhalter füllen.
export default function PrivacyPage() {
  return (
    <main className="page max-w-2xl">
      <h1 className="h1">Datenschutz</h1>
      <div className="card space-y-6 text-muted">
        <p className="badge badge-ember">Entwurf – wird vor dem öffentlichen Start rechtlich geprüft</p>

        <Section title="Wer ist verantwortlich?">
          <p>[Name und Anschrift des Betreibers wie im Impressum], E-Mail: [E-Mail-Adresse]</p>
        </Section>

        <Section title="Warteliste">
          <p>
            Wenn du dich auf die Warteliste einträgst, speichern wir deine E-Mail-Adresse, optional deine Rolle am Spieltisch und den Zeitpunkt deiner
            Einwilligung. Wir nutzen die Daten nur, um dich über den Start von Erzählfeuer und Testrunden zu informieren.
          </p>
          <p>
            Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Du kannst sie jederzeit widerrufen: über den Link zum Austragen in jeder
            E-Mail oder mit einer kurzen Nachricht an uns. Dann löschen wir deine Adresse.
          </p>
        </Section>

        <Section title="Konto und Spiel">
          <p>
            Für ein Konto speichern wir deine E-Mail-Adresse, deinen Anzeigenamen und dein Passwort (nur verschlüsselt als Hash). Dazu kommen die Inhalte,
            die du im Spiel erstellst: Kampagnen, Szenen, Beiträge, Würfe und Charaktere. Rechtsgrundlage ist die Bereitstellung des Dienstes (Art. 6 Abs. 1
            lit. b DSGVO).
          </p>
          <p>Wir setzen nur ein technisch notwendiges Cookie, damit du angemeldet bleibst. Es gibt kein Tracking und keine Werbe-Cookies.</p>
        </Section>

        <Section title="Hosting">
          <p>Erzählfeuer läuft auf einem eigenen Server in [Land/Rechenzentrum, z. B. Deutschland]. Schriftarten werden von unserem Server geladen, nicht von Google.</p>
        </Section>

        <Section title="KI-Funktionen">
          <p>
            Die Spielleitung einer Kampagne kann KI-Funktionen einschalten (Zusammenfassungen, Kampagnen-Gedächtnis, Fragen an das Gedächtnis). Erst dann
            werden dafür nötige Kampagneninhalte – Szenenbeiträge, Gedächtnis-Einträge und gestellte Fragen – an den KI-Dienst Mammouth AI SAS
            (Paris, Frankreich; Verarbeitung im EWR) übertragen. Mammouth leitet sie zur Verarbeitung an das Sprachmodell Claude der Anthropic PBC (USA)
            weiter. Nach Angaben von Mammouth werden die Inhalte nicht zum Training von Modellen verwendet und beim Modellanbieter höchstens 30 Tage
            gespeichert. Für Zusammenfassungen und Antworten an Spieler werden nur Inhalte verwendet, die alle Spieler sehen dürfen.
            Ohne eingeschaltete KI-Funktionen werden keine Inhalte übertragen.
          </p>
          <p>
            Wer eine Kampagne mit KI entwerfen lässt, stimmt dem im Formular ausdrücklich zu. Dann werden die eingegebenen Angaben und der jeweilige Entwurf auf
            demselben Weg übertragen. Entwürfe sieht nur, wer sie erstellt hat. Wir speichern sie, bis daraus eine Kampagne angelegt oder der Entwurf gelöscht wird.
          </p>
          <p>[Rechtsgrundlage, Angaben zur Übermittlung in ein Drittland und Speicherdauer beim Anbieter – vor dem öffentlichen Start ergänzen]</p>
        </Section>

        <Section title="Deine Rechte">
          <p>
            Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch. Außerdem kannst du
            dich bei einer Datenschutz-Aufsichtsbehörde beschweren.
          </p>
        </Section>
      </div>
    </main>
  );
}
