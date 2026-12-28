// Erzeugt die 5 Karussell-Bilder für den vierten Instagram-Post: Update #3 – Kampagne mit KI entwerfen (1080 × 1350).
// Aufruf im Ordner "social":  npm run post-04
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
  ${label('Update #3', 760, 'middle', 540)}
  ${text(540, 870, 'Von der Idee', { size: 100, font: SERIF, anchor: 'middle' })}
  ${text(540, 980, 'zur Kampagne', { size: 100, font: SERIF, anchor: 'middle', fill: C.accent })}
  ${text(540, 1060, 'Die KI schlägt vor. Du entscheidest.', { size: 42, fill: C.muted, anchor: 'middle' })}
  ${text(540, 1165, 'Wischt weiter, so geht’s →', { size: 30, anchor: 'middle' })}
`);

// ---------- Bild 2: So geht's ----------
const slide2 = frame(2, `
  ${label('So geht’s')}
  ${card(260, '01', 'Idee aufschreiben', 'Ein paar Sätze reichen. Dazu Stimmung, Länge', 'und Themen, die nicht vorkommen sollen.')}
  ${card(520, '02', 'Entwurf bekommen', 'Hintergrund, Personen, Orte, Handlungsfäden', 'und drei Startszenen.')}
  ${card(780, '03', 'Deins draus machen', 'Ändern, streichen, ergänzen. Erst dein Klick', 'macht daraus eine Kampagne.')}
  ${text(96, 1100, 'Lieber alles selbst schreiben? Geht genauso.', { size: 34, fill: C.muted })}
`);

// ---------- Bild 3: Skizze des Entwurfs ----------
const B = { x: 70, y: 250, w: 940, h: 900 };
const ph = { paper: '#f7f1e8', line: '#cbbfb0', ink: '#2b211d', quiet: '#7a6a5d', chip: '#fbe3cf', deep: '#b4601f' };
const btext = (dx, y, s, o = {}) => text(B.x + dx, B.y + y, s, { fill: ph.ink, size: 24, ...o });
const box = (dx, y, w, h, { fill = '#ffffff', stroke = ph.line, dash = false } = {}) =>
  `<rect x="${B.x + dx}" y="${B.y + y}" width="${w}" height="${h}" rx="14" fill="${fill}" stroke="${stroke}" stroke-width="2"${dash ? ' stroke-dasharray="8 6"' : ''}/>`;
const pill = (dx, y, w, s) =>
  `<rect x="${B.x + dx}" y="${B.y + y}" width="${w}" height="36" rx="18" fill="${ph.chip}" stroke="${C.accent}"/>${btext(dx + w / 2, y + 25, s, { size: 19, anchor: 'middle', fill: ph.deep, weight: 600 })}`;
const redo = (y) => btext(910, y, 'Neu vorschlagen', { size: 22, weight: 600, fill: ph.deep, anchor: 'end' });

const slide3 = frame(3, `
  ${label('Der Entwurf', 160)}
  ${text(96, 222, 'Alles lässt sich ändern.', { size: 44, font: SERIF })}
  <rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" rx="36" fill="${ph.paper}" stroke="${C.cardLine}" stroke-width="3"/>
  ${btext(30, 62, 'Titel', { size: 30, font: SERIF, weight: 700 })}${redo(62)}
  ${box(30, 84, 880, 66)}${btext(52, 126, 'Nebel über Trübwasser', { size: 27 })}
  ${btext(30, 212, 'Personen', { size: 30, font: SERIF, weight: 700 })}${redo(212)}
  ${box(30, 234, 880, 270)}
  ${btext(52, 278, 'Fährfrau Runa', { size: 27, weight: 700 })}${btext(888, 278, 'Streichen', { size: 22, fill: ph.quiet, anchor: 'end' })}
  ${btext(52, 322, 'Bringt jeden über den See und stellt keine Fragen.')}
  ${box(52, 350, 836, 130, { fill: '#fdf6ee', stroke: C.accent, dash: true })}
  ${btext(72, 390, 'Geheimnis', { size: 22, weight: 700 })}${pill(200, 365, 200, 'Nur Spielleitung')}
  ${btext(72, 448, 'Sie weiß, wer nachts die Laternen löscht.')}
  ${btext(30, 566, 'Startszenen', { size: 30, font: SERIF, weight: 700 })}${redo(566)}
  ${box(30, 588, 880, 78)}${btext(52, 636, '1 · Die letzte Fähre', { size: 25, weight: 600 })}${btext(888, 636, 'Sofort offen', { size: 22, fill: ph.quiet, anchor: 'end' })}
  ${box(30, 678, 880, 78)}${btext(52, 726, '2 · Licht im Schilf', { size: 25, weight: 600 })}${btext(888, 726, 'Öffnest du später', { size: 22, fill: ph.quiet, anchor: 'end' })}
  <rect x="${B.x + 30}" y="${B.y + 792}" width="330" height="72" rx="16" fill="${C.accent}"/>${btext(195, 838, 'Kampagne anlegen', { size: 27, weight: 700, anchor: 'middle' })}
  ${text(540, 1206, 'Skizze – Namen und Texte sind Beispiele', { size: 26, fill: C.muted, anchor: 'middle', italic: true })}
`);

// ---------- Bild 4: Klare Regeln für die KI ----------
const point = (y, title, l1) => `
  ${emberDot(110, y - 14)}
  ${text(146, y, title, { size: 50, font: SERIF })}
  ${text(146, y + 52, l1, { size: 32, fill: C.muted })}`;

const slide4 = frame(4, `
  ${label('Klare Regeln')}
  ${text(96, 320, 'Werkzeug,', { size: 76, font: SERIF })}
  ${text(96, 410, 'keine Spielleitung.', { size: 76, font: SERIF, fill: C.accent })}
  ${point(550, 'Nur, wenn du es willst', 'Ohne deinen Klick macht die KI nichts.')}
  ${point(700, 'Du hast das letzte Wort', 'Vorher sieht den Entwurf niemand außer dir.')}
  ${point(850, 'Geheimnisse bleiben geheim', 'Was nur du wissen sollst, sehen Spieler nicht.')}
  ${point(1000, 'Erzählen musst du selbst', 'Und genau so soll es sein.')}
`);

// ---------- Bild 5: Frage an die Community ----------
const option = (y, letter, title, sub) => `
  <rect x="96" y="${y}" width="888" height="140" rx="24" fill="${C.card}" stroke="${C.cardLine}" stroke-width="2"/>
  <circle cx="166" cy="${y + 70}" r="38" fill="${C.accent}"/>
  ${text(166, y + 84, letter, { size: 40, weight: 700, fill: C.bg, anchor: 'middle' })}
  ${text(232, y + 62, title, { size: 44, font: SERIF })}
  ${text(232, y + 106, sub, { size: 28, fill: C.muted })}`;

const slide5 = frame(5, `
  ${label('Eure Meinung')}
  ${text(96, 320, 'KI bei der', { size: 80, font: SERIF })}
  ${text(96, 414, 'Vorbereitung?', { size: 80, font: SERIF, fill: C.accent })}
  ${option(480, 'A', 'Nein, alles von Hand', 'Das Ausdenken ist der halbe Spaß')}
  ${option(640, 'B', 'Als Ideengeber', 'Ein paar Funken, den Rest mache ich')}
  ${option(800, 'C', 'Gern ein ganzer Entwurf', 'Ich passe ihn dann an meine Runde an')}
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
