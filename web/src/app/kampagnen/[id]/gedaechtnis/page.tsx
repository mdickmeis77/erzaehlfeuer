import Link from "next/link";
import { setAiEnabled } from "@/app/actions/ai";
import { AskForm } from "@/components/ai/AskForm";
import { MemoryEntryForm } from "@/components/ai/MemoryEntryForm";
import { LiveRefresh } from "@/components/LiveRefresh";
import { DAILY_LIMITS, aiConfigured, aiFake, monthlyUsage } from "@/lib/ai";
import { listMemory, visibleSummaries } from "@/lib/aiData";
import { MEMORY_KINDS, MEMORY_KIND_LABEL, visibleEntries } from "@/lib/aiPrompts";
import { requireUser } from "@/lib/auth";
import { requireCampaign } from "@/lib/campaign";
import { isGm } from "@/lib/visibility";

export const metadata = { title: "Gedächtnis – Erzählfeuer" };

const dateFmt = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeZone: "Europe/Berlin" });
const dollars = (usd: number) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "USD" }).format(usd);

export default async function MemoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/kampagnen/${id}/gedaechtnis`);
  const { campaign, role } = await requireCampaign(id, user.id);
  const gm = isGm(role);

  const [all, summaries, usage] = await Promise.all([listMemory(id), visibleSummaries(id, { userId: user.id, role }), gm ? monthlyUsage(id) : Promise.resolve(null)]);
  const entries = visibleEntries(all, gm);
  const drafts = gm ? all.filter((e) => e.status === "draft") : [];
  const limit = DAILY_LIMITS[gm ? "gm" : "player"]["memory-ask"];

  return (
    <main className="page max-w-4xl">
      <LiveRefresh campaignId={id} />
      <Link href={`/kampagnen/${id}`} className="hint">
        ← {campaign.name}
      </Link>
      <h1 className="h1 mt-2">Kampagnen-Gedächtnis</h1>
      <p className="mb-6 max-w-2xl text-muted">
        Personen, Orte, Gegenstände und offene Fäden der Kampagne. Die KI schlägt Einträge vor, die Spielleitung prüft und gibt sie frei.
        {!gm && " Du siehst nur, was deine Gruppe wissen kann."}
      </p>

      {/* Einstellungen und Einwilligung (Spielleitung) */}
      {gm && (
        <section className="card mb-6 space-y-3">
          <h2 className="h2 mb-0">KI-Funktionen</h2>
          {!aiConfigured() && <p className="error">Die KI ist auf diesem Server noch nicht eingerichtet (es fehlt der API-Schlüssel).</p>}
          {aiFake() && <p className="hint">Testmodus: Die KI liefert Beispieltexte, es entstehen keine Kosten.</p>}
          {campaign.aiEnabled ? (
            <>
              <p>
                Eingeschaltet
                {campaign.aiConsentAt && <span className="hint"> seit {dateFmt.format(campaign.aiConsentAt)}</span>}.
                {usage && (
                  <span className="hint">
                    {" "}
                    Diesen Monat: {usage.calls} {usage.calls === 1 ? "Aufruf" : "Aufrufe"}, etwa {dollars(usage.usd)}.
                  </span>
                )}
              </p>
              <form action={setAiEnabled.bind(null, id)}>
                <input type="hidden" name="enable" value="0" />
                <button className="btn btn-quiet">Ausschalten</button>
              </form>
            </>
          ) : (
            <form action={setAiEnabled.bind(null, id)} className="space-y-3">
              <input type="hidden" name="enable" value="1" />
              <p className="text-muted">
                Für Zusammenfassungen und das Gedächtnis werden Inhalte dieser Kampagne (Szenenbeiträge, Gedächtnis-Einträge, Fragen) an den
                KI-Dienst Mammouth AI (Paris) übertragen und von dort an das Sprachmodell Claude von Anthropic weitergegeben. Für Spieler-Zusammenfassungen und Fragen von Spielern verwendet die KI nur
                Spielerwissen – keine SL-Notizen, nichts Geflüstertes, keine verdeckten Würfe.
              </p>
              <label className="check items-start">
                <input type="checkbox" name="consent" required className="mt-0.5" />
                <span className="text-sm">Ich habe meine Runde informiert und bin einverstanden, dass Kampagneninhalte dafür an Mammouth AI und Anthropic gehen.</span>
              </label>
              <button className="btn btn-primary">KI-Funktionen einschalten</button>
            </form>
          )}
        </section>
      )}
      {!gm && !campaign.aiEnabled && <p className="card mb-6 text-muted">Die Spielleitung hat die KI-Funktionen für diese Kampagne noch nicht eingeschaltet.</p>}

      {campaign.aiEnabled && (
        <div className="mb-6">
          <AskForm campaignId={id} limitHint={`Bis zu ${limit} Fragen pro Tag. Die Antworten stützen sich nur auf freigegebene Einträge und Zusammenfassungen${gm ? "" : ", die du sehen darfst"}.`} />
        </div>
      )}

      {/* Entwürfe zur Prüfung */}
      {drafts.length > 0 && (
        <section className="mb-8">
          <h2 className="h2">Zur Prüfung ({drafts.length})</h2>
          <p className="hint mb-3">Vorschläge der KI. Prüfe sie, passe sie an und gib sie frei – oder lösche sie.</p>
          <ul className="space-y-3">
            {drafts.map((e) => (
              <li key={e.id} className="card !p-3 border-dashed">
                <MemoryEntryForm campaignId={id} entry={e} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Freigegebene Einträge nach Art */}
      <section className="mb-8">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="h2 mb-0">Was wir wissen</h2>
        </div>
        {entries.length === 0 ? (
          <p className="hint">Noch keine Einträge.{gm && " Lass dir in einer Szene Vorschläge machen oder lege selbst welche an."}</p>
        ) : (
          <div className="space-y-6">
            {MEMORY_KINDS.filter((k) => entries.some((e) => e.kind === k)).map((k) => (
              <div key={k}>
                <p className="eyebrow mb-2">{MEMORY_KIND_LABEL[k]}</p>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {entries
                    .filter((e) => e.kind === k)
                    .map((e) => (
                      <li key={e.id} className={`card !p-3 ${e.visibility === "gm" ? "border-dashed" : ""}`}>
                        <p className="font-semibold">
                          {e.name} {e.visibility === "gm" && <span className="badge badge-ember ml-1">Nur Spielleitung</span>}
                        </p>
                        {e.description && <p className="mt-1 text-sm text-muted whitespace-pre-line">{e.description}</p>}
                        {gm && (
                          <details className="mt-2">
                            <summary className="hint cursor-pointer text-xs">Bearbeiten</summary>
                            <div className="mt-2">
                              <MemoryEntryForm campaignId={id} entry={e} />
                            </div>
                          </details>
                        )}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        )}
        {gm && (
          <details className="card mt-4 !p-3">
            <summary className="cursor-pointer font-semibold">Eintrag selbst anlegen</summary>
            <div className="mt-3">
              <MemoryEntryForm campaignId={id} />
            </div>
          </details>
        )}
      </section>

      {/* Zusammenfassungen */}
      <section>
        <h2 className="h2">Was bisher geschah</h2>
        {summaries.length === 0 ? (
          <p className="hint">Noch keine freigegebenen Zusammenfassungen.</p>
        ) : (
          <ul className="space-y-3">
            {summaries.map((s) => (
              <li key={s.sceneId} className="card">
                <Link href={`/kampagnen/${id}/szenen/${s.sceneId}`} className="font-semibold hover:underline">
                  {s.sceneTitle}
                </Link>
                {s.publishedAt && <span className="hint ml-2 text-xs">{dateFmt.format(s.publishedAt)}</span>}
                <p className="mt-1 whitespace-pre-line text-muted">{s.body}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
