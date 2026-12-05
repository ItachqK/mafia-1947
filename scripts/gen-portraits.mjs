import fs from 'node:fs';

const STYLE =
  'vintage 1947 sepia studio photograph, plain dark aged background, soft side light, heavy film grain, scratched old photo, photorealistic, half body portrait facing camera';

const jobs = [
  // roles
  ['role-citizen', 'smiling young man in light summer suit and straw boater hat, friendly honest face'],
  ['role-mafia', 'stern man in dark pinstripe suit and black fedora, thin mustache, cigarette in mouth'],
  ['role-don', 'powerful older mafia boss in double breasted suit, bow tie, gold watch chain, cold commanding eyes'],
  ['role-consigliere', 'thin balding man with round glasses and slim tie, holding a folded newspaper, sly thoughtful look'],
  ['role-blackmailer', 'elegant woman in 1940s dark evening dress and long gloves, dark lipstick, knowing smile, sealed envelope in hand'],
  ['role-sheriff', 'detective in trench coat and fedora, small metal badge on lapel, sharp tired eyes'],
  ['role-sergeant', 'police sergeant in 1940s uniform with visor cap and tie, stern honest face'],
  ['role-doctor', 'doctor in dark coat with stethoscope around his neck, round glasses, kind serious face'],
  ['role-nurse', 'nurse in 1940s uniform with white cap, holding small medical bag, warm caring face'],
  ['role-harlot', 'glamorous cabaret woman in sequined dress with feather boa, red lips, smoky stage light'],
  ['role-bodyguard', 'huge broad shouldered man in long overcoat and flat cap, scar on cheek, protective stance'],
  ['role-vigilante', 'lone man in trench coat and wide brim hat, face half hidden in shadow, determined jaw'],
  ['role-hunter', 'weathered man in tweed flat cap holding binoculars, sharp patient eyes'],
  ['role-lawyer', 'confident lawyer in dark three-piece suit with pocket watch chain, thin moustache'],
  ['role-mayor', 'dignified mayor in formal suit with heavy chain of office medallion, thick mustache'],
  ['role-maniac', 'wild-eyed disheveled man with messy hair and unsettling grin, dark stained shirt'],
  ['role-jester', 'creepy aging circus clown with painted smile on wrinkled face, dim spotlight'],
  // player faces
  ['avatar-01', 'bartender in white shirt and suspenders behind bar, rolled sleeves, friendly'],
  ['avatar-02', 'taxi driver in cap and leather coat leaning on car door, smirk'],
  ['avatar-03', 'waitress in 1940s uniform dress with apron and name tag, warm smile'],
  ['avatar-04', 'pianist in rumpled jacket and bow tie, artistic messy hair'],
  ['avatar-05', 'postman in uniform cap holding leather mail bag, cheerful'],
  ['avatar-06', 'elderly tailor with measuring tape around neck and spectacles'],
  ['avatar-07', 'young boxer with bruised nose in flat cap, bare shoulders'],
  ['avatar-08', 'reporter with notebook and pressed cap, inquisitive eyes'],
  ['avatar-09', 'telephone operator woman in headset and high collar blouse'],
  ['avatar-10', 'grocer in apron and flat cap, arms crossed, gruff'],
];

const UA = { 'User-Agent': 'Mafia1947/1.3 (card art)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchImage(url, attempt = 0) {
  const res = await fetch(url, { headers: UA });
  if (res.status === 402 || res.status === 429) {
    const wait = 45000 + attempt * 30000;
    console.log(`  quota ${res.status}, ждём ${Math.round(wait / 1000)}s…`);
    if (attempt >= 8) throw new Error('quota exhausted');
    await sleep(wait);
    return fetchImage(url, attempt + 1);
  }
  if (!res.ok) throw new Error(`http ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 20000) throw new Error(`too small ${buf.length}`);
  return buf;
}

async function gen(slug, subject, seed) {
  const out = `public/portraits/${slug}.jpg`;
  if (fs.existsSync(out) && fs.statSync(out).size > 20000 && process.env.FORCE !== '1') {
    console.log(`SKIP ${slug}`);
    return;
  }
  const prompt = encodeURIComponent(`${subject}, ${STYLE}`);
  const base = `https://image.pollinations.ai/prompt/${prompt}?width=768&height=1024&nologo=true&seed=${seed}`;
  try {
    let buf;
    try {
      buf = await fetchImage(`${base}&model=flux`);
    } catch (fluxError) {
      console.log(`  flux не вышло (${fluxError.message}), пробую turbo`);
      buf = await fetchImage(`${base}&model=turbo`);
    }
    fs.writeFileSync(out, buf);
    console.log(`OK ${slug} ${Math.round(buf.length / 1024)}kb`);
  } catch (error) {
    console.log(`FAIL ${slug} ${error.message}`);
  }
  await sleep(2500);
}

let i = 0;
for (const [slug, subject] of jobs) {
  i += 1;
  await gen(slug, subject, 1947 + i * 13);
}
console.log('generation pass complete');
