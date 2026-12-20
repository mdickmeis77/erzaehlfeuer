import Link from "next/link";
import { redirect } from "next/navigation";
import { LevelUpWizard } from "@/components/levelup/LevelUpWizard";
import { requireUser } from "@/lib/auth";
import { requireCampaign } from "@/lib/campaign";
import { requireCharacter } from "@/lib/character";

export const metadata = { title: "Stufenaufstieg – Erzählfeuer" };

export default async function LevelUpPage({ params }: { params: Promise<{ id: string; characterId: string }> }) {
  const { id, characterId } = await params;
  const user = await requireUser(`/kampagnen/${id}/charaktere/${characterId}/aufstieg`);
  const { role } = await requireCampaign(id, user.id);
  const character = await requireCharacter(id, characterId, { userId: user.id, role });
  // Ohne Freigabe der Spielleitung kein Aufstieg
  if (character.levelUnlocked <= character.level) redirect(`/kampagnen/${id}/charaktere/${characterId}`);

  return (
    <main className="page max-w-3xl">
      <Link href={`/kampagnen/${id}/charaktere/${characterId}`} className="hint">
        ← {character.name}
      </Link>
      <p className="eyebrow mt-2">Stufenaufstieg</p>
      <h1 className="h1">
        {character.name}: Stufe {character.level} → {character.level + 1}
      </h1>
      <LevelUpWizard campaignId={id} characterId={character.id} build={character.build} level={character.level} />
    </main>
  );
}
