import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { DraftEditor } from "@/components/ai/DraftEditor";
import { getDb, schema } from "@/db";
import { DRAFT_LIMITS } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { isUuid } from "@/lib/campaign";

export const metadata = { title: "Entwurf prüfen · Erzählfeuer" };

export default async function DraftPage({ params }: { params: Promise<{ draftId: string }> }) {
  const { draftId } = await params;
  const user = await requireUser(`/kampagnen/neu/ki/${draftId}`);
  if (!isUuid(draftId)) notFound();
  const [draft] = await getDb()
    .select()
    .from(schema.campaignDrafts)
    .where(and(eq(schema.campaignDrafts.id, draftId), eq(schema.campaignDrafts.userId, user.id)));
  if (!draft) notFound();

  return (
    <main className="page min-w-0 max-w-3xl">
      <Link href="/kampagnen/neu" className="hint">
        ← Neue Kampagne
      </Link>
      <p className="eyebrow mt-2">Entwurf – nur du siehst ihn</p>
      <h1 className="h1">Entwurf prüfen</h1>
      <p className="mb-6 text-muted">
        Ändere, streiche oder ergänze, was du möchtest. Einzelne Teile kannst du neu vorschlagen lassen (bis zu {DRAFT_LIMITS["campaign-part"].user} Mal pro Tag), der
        Rest bleibt dabei unverändert. Achte darauf, dass keine Namen aus fremden Büchern, Spielen oder Filmen vorkommen.
      </p>
      <DraftEditor draftId={draft.id} initial={draft.content} />
    </main>
  );
}
