import { notFound } from "next/navigation";
import { LiveRefresh } from "@/components/LiveRefresh";
import { StreamView, type StreamLayout } from "@/components/stream/StreamView";
import { loadStream } from "@/lib/stream";

export const metadata = { title: "Erzählfeuer – Stream", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Öffentliche Stream-Ansicht über einen geheimen Link (ohne Anmeldung, damit OBS sie direkt laden kann)
export default async function StreamPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ ansicht?: string }> }) {
  const { token } = await params;
  const { ansicht } = await searchParams;
  const data = await loadStream(token);
  if (!data) notFound();
  const layout: StreamLayout = ansicht === "overlay" ? "overlay" : "seite";

  return (
    <>
      {/* Kopf- und Fußzeile der App gehören nicht in den Stream; das Overlay braucht einen durchsichtigen Hintergrund */}
      <style>{`[data-site-header],[data-site-footer]{display:none!important}${layout === "overlay" ? "html,body{background:transparent!important}" : ""}`}</style>
      {/* OBS: bei Ausfall der Live-Verbindung alle 10 s nachladen */}
      <LiveRefresh streamToken={token} fallbackMs={10_000} />
      <StreamView data={data} layout={layout} now={Date.now()} />
    </>
  );
}
