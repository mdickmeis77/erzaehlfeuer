import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { createCampaign } from "@/app/actions/campaign";
import { getDb, schema } from "@/db";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Neue Kampagne · Erzählfeuer" };

export default async function NewCampaignPage({ searchParams }: { searchParams: Promise<{ fehler?: string }> }) {
  const user = await requireUser("/kampagnen/neu");
  const { fehler } = await searchParams;
  const drafts = await getDb()
    .select({ id: schema.campaignDrafts.id, content: schema.campaignDrafts.content })
    .from(schema.campaignDrafts)
    .where(eq(schema.campaignDrafts.userId, user.id))
    .orderBy(desc(schema.campaignDrafts.updatedAt));
  return (
    <main className="page-narrow">
      <p className="eyebrow">Du wirst die Spielleitung</p>
      <h1 className="h1">Neue Kampagne</h1>
      <Link href="/kampagnen/neu/ki" className="card card-link mb-4 block">
        <h2 className="h2 mb-1">✨ Mit KI entwerfen</h2>
        <p className="hint">Du gibst eine Idee vor und bekommst einen Entwurf mit Hintergrund, Personen, Orten und Startszenen. Du prüfst und änderst alles.</p>
      </Link>
      {drafts.length > 0 && (
        <section className="mb-4">
          <h2 className="h2">Deine offenen Entwürfe</h2>
          <ul className="space-y-2">
            {drafts.map((d) => (
              <li key={d.id}>
                <Link href={`/kampagnen/neu/ki/${d.id}`} className="card card-link block !p-3">
                  {d.content.title || "Ohne Namen"}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <h2 className="h2">Selbst anlegen</h2>
      <form action={createCampaign} className="card space-y-4">
        <label className="field">
          <span>Name der Kampagne</span>
          <input className="input" name="name" required minLength={2} maxLength={80} placeholder="z. B. Die Nebelküste" />
        </label>
        <label className="field">
          <span>Worum geht es? (optional)</span>
          <textarea className="input" name="description" maxLength={2000} placeholder="Ein, zwei Sätze für deine Spieler" />
        </label>
        {fehler === "name" && <p className="error">Der Name muss mindestens 2 Zeichen lang sein.</p>}
        <button className="btn btn-primary w-full">Kampagne anlegen</button>
      </form>
    </main>
  );
}
