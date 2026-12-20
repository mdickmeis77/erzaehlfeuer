// Erzeugt die 5 Karussell-Bilder für den dritten Instagram-Post: Update #2 – Kampf ohne Karte (1080 × 1350).
// Aufruf im Ordner "social":  npm run post-03
// Ergebnis: slide-1.svg … slide-5.svg und slide-1.png … slide-5.png in diesem Ordner.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const OUT = dirname(fileURLToPath(import.meta.url));
const W = 1080;
const H = 1350;
const TOTAL = 5;

// Dieselbe Farbwelt wie Post 1 und die App
const C = {
  bg: '#1b1412',
  card: '#261c18',
  cardLine: '#3d2f29',
  text: '#f4ebe0',
  muted: '#c2b09e',
  accent: '#ee8a3c',
  ember: '#ffc27a',
  log: '#6b4a3a',
};
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Segoe UI', Arial, sans-serif";

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const text = (x, y, s, { size = 40, font = SANS, fill = C.text, weight = 400, anchor = 'start', italic = false, spacing = 0 } = {}) =>
  `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${italic ? ' font-style="italic"' : ''}${spacing ? ` letter-spacing="${spacing}"` : ''}>${esc(s)}</text>`;

const label = (s, y = 200, anchor = 'start', x = 96) =>
  text(x, y, s.toUpperCase(), { size: 30, weight: 700, fill: C.accent, spacing: 6, anchor });

// Lagerfeuer-Symbol (Platzhalter, bis ein Logo von einem Menschen gestaltet ist)
const campfire = (cx, cy, s) => `
  <g transform="translate(${cx} ${cy}) scale(${s})">
    <rect x="-62" y="52" width="124" height="18" rx="9" fill="${C.log}" transform="rotate(-14)"/>
    <rect x="-62" y="52" width="124" height="18" rx="9" fill="${C.log}" transform="rotate(14)"/>
    <path d="M0,-70 C30,-35 45,-10 45,15 A45,45 0 0 1 -45,15 C-45,-10 -30,-30 -12,-48 C-10,-30 -2,-22 4,-20 C8,-35 4,-55 0,-70 Z" fill="${C.accent}"/>
    <path d="M0,-8 C14,6 20,16 20,26 A20,20 0 0 1 -20,26 C-20,14 -11,3 0,-8 Z" fill="${C.ember}"/>
  </g>`;

const emberDot = (x, y, r = 9) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.accent}"/>`;

const frame = (n, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="glow" cx="540" cy="1350" r="760" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${C.accent}" stop-opacity="0.26"/>
      <stop offset="1" stop-color="${C.accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <circle cx="902" cy="1150" r="4" fill="${C.ember}" opacity="0.55"/>
  <circle cx="948" cy="1080" r="3" fill="${C.ember}" opacity="0.4"/>
  <circle cx="130" cy="1195" r="3" fill="${C.ember}" opacity="0.45"/>
  ${body}
  ${text(96, 1270, '@erzaehlfeuer', { size: 28, fill: C.muted })}
  ${text(984, 1270, `${n} / ${TOTAL}`, { size: 28, fill: C.muted, anchor: 'end' })}
</svg>`;

const card = (y, num, title, l1, l2, h = 230) => `
  <rect x="96" y="${y}" width="888" height="${h}" rx="24" fill="${C.card}" stroke="${C.cardLine}" stroke-width="2"/>
  ${text(136, y + 64, num, { size: 28, weight: 700, fill: C.accent, spacing: 4 })}
  ${text(136, y + 118, title, { size: 48, font: SERIF })}
  ${text(136, y + 168, l1, { size: 32, fill: C.muted })}
  ${text(136, y + 208, l2, { size: 32, fill: C.muted })}`;

// ---------- Bild 1: Titel mit Logo ----------
// Logo (mit KI erstellt, so auch in der Bildunterschrift erwähnt): quadratischer Ausschnitt um das Wappen, abgerundet
const LOGO = `data:image/jpeg;base64,${readFileSync(join(OUT, '..', '..', 'assets', 'logo_erzaehlfeuer.jpeg')).toString('base64')}`;
const logo = (x, y, size) => `
  <defs><clipPath id="logoClip"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="40"/></clipPath></defs>
  <g clip-path="url(#logoClip)">
    <svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="335 30 675 675">
      <image href="${LOGO}" width="1344" height="756"/>
    </svg>
  </g>
  <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="40" fill="none" stroke="${C.cardLine}" stroke-width="3"/>`;

const slide1 = frame(1, `
  ${logo(250, 90, 580)}
  ${label('Update #2', 760, 'middle', 540)}
  ${text(540, 870, 'Kampf', { size: 104, font: SERIF, anchor: 'middle' })}
  ${text(540, 980, 'ohne Karte', { size: 104, font: SERIF, anchor: 'middle', fill: C.accent })}
  ${text(540, 1060, 'Die Kampfbühne ist da.', { size: 42, fill: C.muted, anchor: 'middle' })}
  ${text(540, 1165, 'Wischt weiter, so sieht sie aus →', { size: 30, anchor: 'middle' })}
`);
// ---------- Bild 2: Warum ohne Raster ----------
const point = (y, title, l1) => `
  ${emberDot(110, y - 14)}
  ${text(146, y, title, { size: 52, font: SERIF })}
  ${text(146, y + 52, l1, { size: 32, fill: C.muted })}`;

const slide2 = frame(2, `
  ${label('Warum ohne Raster?')}
  ${text(96, 320, 'Erzählung statt', { size: 76, font: SERIF })}
  ${text(96, 410, 'Taktikbrett.', { size: 76, font: SERIF, fill: C.accent })}
  ${point(560, 'Keine Felder zählen', '„Ich renne zum Ork“ reicht völlig.')}
  ${point(720, 'Läuft auch am Handy', 'Kein Kartenbauen, kein Figurenschieben.')}
  ${point(880, 'Weniger Vorbereitung', 'Die Spielleitung erzählt, statt Karten zu bauen.')}
  <line x1="96" y1="1010" x2="984" y2="1010" stroke="${C.cardLine}" stroke-width="2"/>
  ${text(96, 1080, 'Statt Raster: drei Zonen – Nahkampf, Nah, Fern.', { size: 34, fill: C.muted })}
`);

// ---------- Bild 3: Skizze der Kampfbühne ----------
const B = { x: 70, y: 250, w: 940, h: 900 };
const ph = { paper: '#f7f1e8', line: '#cbbfb0', tint: '#ece4d8', ink: '#2b211d', quiet: '#7a6a5d', chip: '#fbe3cf', red: '#c0524a' };
const btext = (dx, y, s, o = {}) => text(B.x + dx, B.y + y, s, { fill: ph.ink, size: 22, ...o });

const initChips = [
  ['18', 'Mira', true],
  ['15', 'Goblin 1', false],
  ['12', 'Thorin', false],
  ['9', 'Goblin 2', false],
  ['6', 'Goblin 3', false],
];
let cx = 30;
const chips = initChips
  .map(([n, name, cur]) => {
    const w = 40 + name.length * 13 + 30;
    const svg = `<rect x="${B.x + cx}" y="${B.y + 120}" width="${w}" height="44" rx="22" fill="${cur ? ph.chip : '#ffffff'}" stroke="${cur ? C.accent : ph.line}" stroke-width="2"/>
      ${btext(cx + 18, 150, n, { size: 20, fill: ph.quiet })}${btext(cx + 50, 150, name, { size: 20, weight: cur ? 700 : 400, fill: cur ? '#b4601f' : ph.ink })}`;
    cx += w + 10;
    return svg;
  })
  .join('');

const zoneW = 284;
const zone = (i, name) => {
  const dx = 30 + i * (zoneW + 14);
  return `<rect x="${B.x + dx}" y="${B.y + 200}" width="${zoneW}" height="620" rx="16" fill="none" stroke="${ph.line}" stroke-width="2" stroke-dasharray="8 6"/>
    ${btext(dx + 16, 240, name, { size: 22, weight: 700 })}`;
};
// Karte in einer Zone
const unit = (i, slot, name, sub, hp, opts = {}) => {
  const dx = 30 + i * (zoneW + 14) + 12;
  const y = 262 + slot * 130;
  const w = zoneW - 24;
  const cur = opts.current;
  return `<rect x="${B.x + dx}" y="${B.y + y}" width="${w}" height="116" rx="12" fill="#ffffff" stroke="${cur ? C.accent : ph.line}" stroke-width="${cur ? 4 : 2}"/>
    ${opts.npc ? `<rect x="${B.x + dx}" y="${B.y + y}" width="6" height="116" rx="3" fill="${ph.red}"/>` : ''}
    ${btext(dx + 18, y + 36, name, { size: 23, weight: 700, fill: cur ? '#b4601f' : ph.ink })}
    ${btext(dx + 18, y + 64, sub, { size: 17, fill: ph.quiet })}
    ${typeof hp === 'number'
      ? `<rect x="${B.x + dx + 18}" y="${B.y + y + 80}" width="${w - 36}" height="10" rx="5" fill="${ph.tint}"/><rect x="${B.x + dx + 18}" y="${B.y + y + 80}" width="${(w - 36) * hp}" height="10" rx="5" fill="${C.accent}"/>`
      : btext(dx + 18, y + 94, hp, { size: 18, fill: hp === 'Schwer verletzt' ? ph.red : ph.quiet, weight: 600 })}
    ${opts.badge ? `<rect x="${B.x + dx + w - 104}" y="${B.y + y + 14}" width="90" height="30" rx="15" fill="${ph.chip}" stroke="${C.accent}"/>${btext(dx + w - 59, y + 35, opts.badge, { size: 16, anchor: 'middle', fill: '#b4601f' })}` : ''}`;
};

const slide3 = frame(3, `
  ${label('Die Kampfbühne', 160)}
  ${text(96, 222, 'Wer ist dran, wer steht wo?', { size: 44, font: SERIF })}
  <rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" rx="36" fill="${ph.paper}" stroke="${C.cardLine}" stroke-width="3"/>
  ${btext(30, 62, '⚔ Kampf · Runde 2', { size: 30, font: SERIF, weight: 700 })}
  ${btext(910, 62, 'Am Zug: Mira', { size: 24, weight: 700, fill: '#b4601f', anchor: 'end' })}
  ${chips}
  ${zone(0, 'Nahkampf')}${zone(1, 'Nah')}${zone(2, 'Fern')}
  ${unit(0, 0, 'Thorin', 'Kämpfer · 31/44 TP', 0.7)}
  ${unit(0, 1, 'Goblin 1', 'Gegner', 'Schwer verletzt', { npc: true })}
  ${unit(0, 2, 'Goblin 2', 'Gegner', 'Verletzt', { npc: true, badge: 'Liegend' })}
  ${unit(1, 0, 'Mira', 'Schurkin · 22/27 TP', 0.8, { current: true })}
  ${unit(2, 0, 'Goblin 3', 'Gegner · Bogen', 'Unverletzt', { npc: true })}
  ${btext(470, 868, 'Gegner zeigen nur Stufen – die genauen TP kennt nur die Spielleitung.', { size: 19, fill: ph.quiet, anchor: 'middle' })}
  ${text(540, 1206, 'Skizze – Namen und Werte sind Beispiele', { size: 26, fill: C.muted, anchor: 'middle', italic: true })}
`);

// ---------- Bild 4: Geheimnisse und Stream ----------
const slide4 = frame(4, `
  ${label('Spannung bleibt')}
  ${card(260, '01', 'Gegner-TP bleiben geheim', 'Spieler sehen „verletzt“ oder „schwer verletzt“ –', 'wie viel noch fehlt, weiß nur die Spielleitung.')}
  ${card(520, '02', 'Hinterhalt!', 'Verdeckte Gegner sieht nur die Spielleitung –', 'bis sie mit einem Klick auftauchen.')}
  ${card(780, '03', 'Für Streamer', 'Die Kampfbühne erscheint live im Overlay:', 'Runde, Reihenfolge, Zonen und Zustände.')}
`);

// ---------- Bild 5: Frage an die Community ----------
const option = (y, letter, title, sub) => `
  <rect x="96" y="${y}" width="888" height="140" rx="24" fill="${C.card}" stroke="${C.cardLine}" stroke-width="2"/>
  <circle cx="166" cy="${y + 70}" r="38" fill="${C.accent}"/>
  ${text(166, y + 84, letter, { size: 40, weight: 700, fill: C.bg, anchor: 'middle' })}
  ${text(232, y + 62, title, { size: 44, font: SERIF })}
  ${text(232, y + 106, sub, { size: 28, fill: C.muted })}`;

const slide5 = frame(5, `
  ${label('Eure Runde')}
  ${text(96, 320, 'Wie spielt ihr', { size: 80, font: SERIF })}
  ${text(96, 414, 'eure Kämpfe?', { size: 80, font: SERIF, fill: C.accent })}
  ${option(480, 'A', 'Mit Raster und Figuren', 'Jedes Feld zählt')}
  ${option(640, 'B', 'Nur im Kopf', 'Die Spielleitung beschreibt, ihr stellt es euch vor')}
  ${option(800, 'C', 'Irgendwas dazwischen', 'Skizze, Zonen, Notizzettel …')}
  ${text(96, 1022, 'Schreibt A, B oder C in die Kommentare!', { size: 36 })}
  ${text(96, 1092, 'Gebaut mit KI als Werkzeug – für Menschen am Tisch.', { size: 28, fill: C.muted })}
`);

const slides = [slide1, slide2, slide3, slide4, slide5];

slides.forEach((svg, i) => {
  const base = join(OUT, `slide-${i + 1}`);
  writeFileSync(`${base}.svg`, svg, 'utf8');
  const png = new Resvg(svg, {
    fitTo: { mode: 'width', value: W },
    font: { loadSystemFonts: true, defaultFontFamily: 'Segoe UI' },
  }).render().asPng();
  writeFileSync(`${base}.png`, png);
  console.log(`slide-${i + 1}.png erstellt`);
});
