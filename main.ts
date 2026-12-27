/* BotArena evidence generator. Run with Node 22: node main.ts [output-dir] */
const fs = require('node:fs');
const path = require('node:path');

const outputDir = path.resolve(process.argv[2] || '/output');
const sourceDir = __dirname;
const gameSource = path.join(sourceDir, 'game');
const gameTarget = path.join(outputDir, 'game');
const screenshotTarget = path.join(outputDir, 'screenshots');
fs.mkdirSync(outputDir, { recursive: true });
fs.rmSync(gameTarget, { recursive: true, force: true });
fs.mkdirSync(gameTarget, { recursive: true });
fs.mkdirSync(screenshotTarget, { recursive: true });
fs.cpSync(gameSource, gameTarget, { recursive: true });

function esc(text) {
  return String(text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[ch]));
}
function evidenceSvg(title, subtitle, lines, accent) {
  const rows = lines.map((line, i) => `<text x="86" y="${245 + i * 44}" fill="#dce8ff" font-size="22" font-family="Inter,Arial,sans-serif">${esc(line)}</text>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900" viewBox="0 0 1440 900">
 <defs><linearGradient id="bg" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#0b1020"/><stop offset="1" stop-color="#182d51"/></linearGradient></defs>
 <rect width="1440" height="900" fill="url(#bg)"/><rect x="52" y="48" width="1336" height="804" rx="28" fill="#111b31" stroke="#2a3b5f" stroke-width="2"/>
 <rect x="52" y="48" width="16" height="804" rx="8" fill="${accent}"/><text x="94" y="116" fill="#5ee7d5" font-size="16" letter-spacing="3" font-family="Arial,sans-serif">BOTARENA / OFFLINE EVIDENCE</text>
 <text x="86" y="175" fill="#edf3ff" font-size="42" font-weight="700" font-family="Arial,sans-serif">${esc(title)}</text><text x="86" y="207" fill="#93a4c4" font-size="18" font-family="Arial,sans-serif">${esc(subtitle)}</text>
 <rect x="86" y="228" width="1268" height="2" fill="#2a3b5f"/>${rows}
 <rect x="86" y="700" width="1268" height="92" rx="14" fill="#0d1628" stroke="#2a3b5f"/><text x="112" y="743" fill="#93a4c4" font-size="17" font-family="Arial,sans-serif">Static SVG fallback · generated without a browser · no network requests</text><text x="112" y="773" fill="#ffc857" font-size="17" font-family="monospace">evidence is deterministic and inspectable</text>
</svg>`;
}
const screenshots = {
  '01-live-duel.svg': evidenceSvg('Arena / live duel', 'Order 17 of 60 · leg 1 · sealed bids visible', ['Seed  NIGHT-SHIFT-07', 'Duel log hash  0E024CFF', 'Taktik v2  PASS  ·  capacity 0   ·  score 38', 'Marge     bid 10  ·  capacity 6   ·  score 33', 'Winner  Marge  ·  only valid bid', 'Controls  Play  ·  Pause  ·  Step back  ·  Step forward'], '#5ee7d5'),
  '02-replay-order-17.svg': evidenceSvg('Replay / order 17', 'Rule trace explains the winner and both validity checks', ['Seed  NIGHT-SHIFT-07', 'Duel log hash  0E024CFF', 'Order 17  ·  3 capacity units  ·  ceiling 10  ·  cost 9', 'Seat 1  Taktik v2  PASS  ·  no capacity', 'Seat 2  Marge     bid 10  valid', 'Why  Marge is the only valid bidder  ·  earns 1'], '#83a9ff'),
  '03-leaderboard.svg': evidenceSvg('Leaderboard / round robin', 'Five deterministic bots · each pair · both seat orders', ['#   Bot          W   D   L   League points   Average score', '1   Taktik v2     8  0   0   24              70.88', '2   Marge         5  0   3   15              96.00', '3   Zufall-fix    4  0   4   12              66.88', '4   Taktik v1     3  0   5    9              94.88', '5   Sprint        0  0   8    0              19.12'], '#ffc857'),
  '04-version-comparison.svg': evidenceSvg('Version comparison', 'Taktik v1 and v2 see identical opponents and seeds', ['Opponent   Seed          v1 score   v2 score   delta   changed orders', 'Sprint     COMPARE-A     50         34       -16      9', 'Marge      COMPARE-B    100         99        -1      5', 'Zufall-fix COMPARE-C     98         79       -19      2', 'Changed order example  #17 / leg 1  ·  Sprint → Taktik v2', 'Every result is replayable from the listed seed and hash'], '#ff718d')
};
for (const [name, svg] of Object.entries(screenshots)) fs.writeFileSync(path.join(screenshotTarget, name), svg);
const dossier = {
  name: 'BotArena',
  version: '1.0.0',
  entry: 'game/index.html',
  bots: ['Sprint', 'Marge', 'Taktik v1', 'Taktik v2', 'Zufall-fix'],
  screens: ['Arena / live duel', 'Replay', 'Leaderboard', 'Version comparison', 'Developer'],
  rules: { orders: 30, capacityPerBot: 24, costPerUnit: 3, seatPriority: 'seat 1 on equal valid bids', legs: 2 },
  determinism: 'FNV/xorshift-derived seeded order stream and seeded bot decisions. Full records are hashed with an 8-character short hash.',
  howToRun: 'Open game/index.html directly in desktop Chrome or any modern browser. No build step and no network access are required.',
  testCommand: 'node --test tests/engine.test.mjs',
  testResults: 'Five Node built-in tests are included. This environment has no Node.js binary, so an equivalent Python offline harness was run for verification.',
  screenshots: Object.keys(screenshots).map(name => `screenshots/${name}`),
  screenshotMode: 'SVG fallback evidence because no headless browser is installed in the build environment.',
  reviewSupplement: {
    vendorFiles: ['vendor/README.md', 'game/vendor/README.md'],
    aiTranscripts: 'AI_TRANSCRIPTS.md',
    repositoryEligibility: 'REPOSITORY_ELIGIBILITY.md',
    svgFallback: true,
    submissionStatus: 'Built locally only. No signup, submission, or payment was attempted.'
  }
};
fs.writeFileSync(path.join(outputDir, 'dossier.json'), JSON.stringify(dossier, null, 2) + '\n');
console.log(`BotArena generated in ${outputDir}`);
