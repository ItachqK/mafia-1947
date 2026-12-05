import { mkdirSync, writeFileSync } from 'node:fs';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const url =
  'https://fonts.googleapis.com/css2?family=Yeseva+One&family=PT+Serif:ital,wght@0,400;0,700;1,400&display=swap';

const css = await fetch(url, { headers: { 'User-Agent': UA } }).then((r) => {
  if (!r.ok) throw new Error(`Google Fonts: ${r.status}`);
  return r.text();
});

mkdirSync(new URL('../src/assets/fonts/', import.meta.url), { recursive: true });
mkdirSync(new URL('../src/', import.meta.url), { recursive: true });

let index = 0;
const urlRe = /url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/g;
const downloads = new Map();
const jobs = [];
for (const match of css.matchAll(urlRe)) {
  if (downloads.has(match[1])) continue;
  const file = `font-${String(index++).padStart(2, '0')}.woff2`;
  downloads.set(match[1], file);
  jobs.push(
    fetch(match[1]).then(async (r) => {
      if (!r.ok) throw new Error(`font download: ${r.status}`);
      writeFileSync(new URL(`../src/assets/fonts/${file}`, import.meta.url), Buffer.from(await r.arrayBuffer()));
    }),
  );
}
await Promise.all(jobs);

const localCss = css.replace(urlRe, (_, remote) => `url('./assets/fonts/${downloads.get(remote)}')`);
writeFileSync(new URL('../src/fonts.css', import.meta.url), `/* Self-hosted Google Fonts: Yeseva One, PT Serif (OFL) */\n${localCss}`);
console.log(`fonts: ${downloads.size} files`);
