"use client";

import { useEffect, useState } from "react";
import { removePushSubscription, savePushSubscription, sendTestPush } from "@/app/actions/push";

type State = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on" | "disabled";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

// Schalter für Push-Benachrichtigungen auf diesem Gerät
export function PushToggle({ publicKey }: { publicKey: string | null }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (!publicKey) return setState("disabled");
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        return setState(isIos() && !isStandalone() ? "ios-install" : "unsupported");
      }
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, [publicKey]);

  const enable = async () => {
    if (!publicKey) return;
    setBusy(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) }));
      const res = await savePushSubscription(JSON.parse(JSON.stringify(sub)), navigator.userAgent);
      if (!res.ok) {
        setMessage(res.error ?? "Das hat nicht geklappt.");
        await sub.unsubscribe();
        return;
      }
      setState("on");
      await sendTestPush();
      setMessage("Eingeschaltet – eine Test-Benachrichtigung ist unterwegs.");
    } catch {
      setMessage("Das hat nicht geklappt. Erlaubt dein Browser Benachrichtigungen?");
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
    } finally {
      setBusy(false);
    }
  };

  if (state === "loading" || state === "disabled") return null;

  return (
    <div className="card space-y-2">
      <h2 className="h2 mb-0">Benachrichtigungen</h2>
      {state === "ios-install" && (
        <p className="hint">
          Auf dem iPhone gehen Benachrichtigungen nur, wenn Erzählfeuer auf dem Home-Bildschirm liegt: unten auf „Teilen“ tippen, dann „Zum
          Home-Bildschirm“. Danach Erzählfeuer von dort öffnen.
        </p>
      )}
      {state === "unsupported" && <p className="hint">Dieser Browser unterstützt leider keine Benachrichtigungen.</p>}
      {state === "denied" && <p className="hint">Benachrichtigungen sind blockiert. Du kannst sie in den Einstellungen deines Browsers für diese Seite erlauben.</p>}
      {state === "off" && (
        <>
          <p className="hint">Erfahre, wenn in einer Async-Szene etwas passiert, dir jemand etwas zuflüstert oder du im Kampf dran bist.</p>
          <button className="btn btn-primary w-full" onClick={enable} disabled={busy}>
            {busy ? "Schalte ein …" : "Auf diesem Gerät einschalten"}
          </button>
        </>
      )}
      {state === "on" && (
        <>
          <p className="hint">Auf diesem Gerät eingeschaltet.</p>
          <button className="btn w-full" onClick={disable} disabled={busy}>
            Ausschalten
          </button>
        </>
      )}
      {message && <p className="hint">{message}</p>}
    </div>
  );
}
