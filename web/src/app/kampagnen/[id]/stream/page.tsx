import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { disableStream, renewStreamLink, saveStreamSettings } from "@/app/actions/stream";
import { CopyButton } from "@/components/CopyButton";
import { requireUser } from "@/lib/auth";
import { requireCampaign } from "@/lib/campaign";
import { listVisibleScenes } from "@/lib/scene";
import { pickStreamScene } from "@/lib/streamRules";
import { isGm } from "@/lib/visibility";

export const metadata = { title: "Stream-Ansicht – Erzählfeuer" };

export default async function StreamSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/kampagnen/${id}/stream`);
  const { campaign, role } = await requireCampaign(id, user.id);
  if (!isGm(role)) redirect(`/kampagnen/${id}`);

  const scenes = (await listVisibleScenes(id, { userId: user.id, role })).filter((s) => s.visibility === "all");
  const auto = pickStreamScene(scenes, null);

  let base = "";
  if (campaign.streamToken) {
    const h = await headers();
    base = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}/stream/${campaign.streamToken}`;
  }
  const links = campaign.streamToken
    ? [
        { label: "Overlay für OBS", hint: "Browser-Quelle mit 1920 × 1080, Hintergrund durchsichtig", url: `${base}?ansicht=overlay` },
        { label: "Ganze Seite", hint: "Für Vollbild im Stream oder als Link für Zuschauer", url: base },
      ]
    : [];

  return (
    <main className="page max-w-3xl">
      <Link href={`/kampagnen/${id}`} className="hint">
        ← {campaign.name}
      </Link>
      <h1 className="h1 mt-2">Stream-Ansicht</h1>
      <p className="mb-6 text-muted">
        Eine Ansicht für dein Publikum: aktuelle Szene, die letzten Beiträge, große Würfelwürfe und die Gruppe mit Trefferpunkten. Geheimes bleibt
        geheim – SL-Notizen, Geflüstertes, verdeckte Würfe und private Szenen erscheinen nie.
      </p>

      <section className="card space-y-4">
        <h2 className="h2 mb-0">Links</h2>
        {links.length === 0 ? (
          <>
            <p className="hint">Die Stream-Ansicht ist aus. Erstelle einen geheimen Link – jeder, der ihn kennt, kann zuschauen.</p>
            <form action={renewStreamLink.bind(null, id)}>
              <button className="btn btn-primary">Stream-Link erstellen</button>
            </form>
          </>
        ) : (
          <>
            {links.map((l) => (
              <div key={l.label} className="space-y-1">
                <p className="font-semibold">{l.label}</p>
                <p className="hint">{l.hint}</p>
                <div className="flex flex-wrap gap-2">
                  <input className="input flex-1 text-sm" readOnly value={l.url} aria-label={l.label} />
                  <CopyButton text={l.url} label="Kopieren" />
                  <a className="btn" href={l.url} target="_blank" rel="noreferrer">
                    Öffnen
                  </a>
                </div>
              </div>
            ))}
            <div className="flex flex-wrap gap-2 border-t border-line pt-4">
              <form action={renewStreamLink.bind(null, id)}>
                <button className="btn">Neuen Link erstellen</button>
              </form>
              <form action={disableStream.bind(null, id)}>
                <button className="btn btn-quiet">Stream-Ansicht ausschalten</button>
              </form>
            </div>
            <p className="hint">Ein neuer Link macht den alten ungültig – praktisch, wenn er versehentlich im Stream zu sehen war.</p>
          </>
        )}
      </section>

      <form action={saveStreamSettings.bind(null, id)} className="card mt-4 space-y-4">
        <h2 className="h2 mb-0">Inhalt</h2>
        <label className="field">
          <span>Szene im Stream</span>
          <select className="input" name="sceneId" defaultValue={campaign.streamSceneId ?? ""}>
            <option value="">Automatisch – neueste Live-Szene{auto ? ` (jetzt: ${auto.title})` : ""}</option>
            {scenes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
                {s.mode === "live" ? " · Live" : ""}
              </option>
            ))}
          </select>
          <span className="hint">Private Szenen stehen hier nicht zur Wahl.</span>
        </label>
        <label className="field">
          <span>Was bisher geschah</span>
          <textarea
            className="input min-h-32"
            name="recap"
            maxLength={1500}
            defaultValue={campaign.streamRecap}
            placeholder="Ein paar Sätze für Zuschauer, die neu dazukommen. Später schreibt das die KI-Zusammenfassung."
          />
        </label>
        <button className="btn btn-primary">Speichern</button>
      </form>
    </main>
  );
}
