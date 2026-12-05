import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const names = [
  'moon', 'sun', 'users', 'user-plus', 'plus', 'minus', 'x', 'check', 'copy', 'link',
  'qr-code', 'play', 'pause', 'skip-forward', 'rotate-ccw', 'download', 'settings-2',
  'volume-2', 'volume-x', 'clock', 'shield', 'cross', 'eye', 'sword', 'skull', 'crown',
  'venetian-mask', 'fingerprint', 'file-text', 'chevron-right', 'chevron-left',
  'arrow-left', 'wifi', 'wifi-off', 'bot', 'gavel', 'target', 'send', 'trash-2',
  'pencil', 'lock', 'key', 'alert-triangle', 'info', 'book-open', 'log-out',
  'circle-dot', 'user', 'shield-check', 'stethoscope', 'search', 'menu',
  'external-link', 'clipboard-list', 'sliders-horizontal', 'rotate-cw', 'door-open',
  'hand', 'hourglass', 'swords', 'flag', 'trophy', 'type', 'scan-eye', 'scale', 'landmark',
  'drama', 'briefcase', 'bell', 'badge-check', 'user-check', 'shield-half', 'theater', 'mic',
  'mic-off', 'volume-1', 'radio', 'timer', 'chevrons-left', 'chevrons-right', 'circle-user',
];

const entries = [];
for (const name of names) {
  const file = new URL(`../node_modules/lucide-static/icons/${name}.svg`, import.meta.url);
  if (!existsSync(file)) {
    console.warn(`missing icon: ${name}`);
    continue;
  }
  const raw = readFileSync(file, 'utf8');
  const inner = raw.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim().replace(/\s+/g, ' ');
  entries.push(`  ${JSON.stringify(name)}: ${JSON.stringify(inner)},`);
}

mkdirSync(new URL('../src/', import.meta.url), { recursive: true });
writeFileSync(
  new URL('../src/icons.ts', import.meta.url),
  `// Lucide icons (ISC License) — https://lucide.dev\nexport const ICONS: Record<string, string> = {\n${entries.join('\n')}\n};\n`,
);
console.log(`icons: ${entries.length}`);
