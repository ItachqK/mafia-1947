import { ICONS } from '../icons';
import type { RoleId } from '../game/types';
import { ROLES } from '../game/roles';

type Accent = { a: string; b: string; coat: string; hat: string };

const ACCENTS: Record<RoleId, Accent> = {
  citizen: { a: '#7f93a8', b: '#24303d', coat: '#2a3037', hat: '#171c22' },
  mafia: { a: '#c0273d', b: '#390810', coat: '#1b1115', hat: '#0d080a' },
  don: { a: '#d4af37', b: '#3a160c', coat: '#21120e', hat: '#0d0908' },
  sheriff: { a: '#77a4c9', b: '#132637', coat: '#1e2b36', hat: '#101820' },
  doctor: { a: '#8fb89a', b: '#0f2a1d', coat: '#d7e0d7', hat: '#24332a' },
  harlot: { a: '#d65b86', b: '#3d0a1d', coat: '#431326', hat: '#1c0b12' },
  maniac: { a: '#ff3b3b', b: '#2d0508', coat: '#1a0d10', hat: '#080607' },
  lawyer: { a: '#c9a85c', b: '#2b2417', coat: '#1f2026', hat: '#111216' },
  bodyguard: { a: '#8fa7bd', b: '#101b26', coat: '#222933', hat: '#0f141a' },
  mayor: { a: '#e0b94f', b: '#2a210b', coat: '#26201a', hat: '#0f0d0a' },
  jester: { a: '#c07ad6', b: '#2c0d38', coat: '#241326', hat: '#140817' },
};

function base(role: RoleId, scene: string, figure: string): string {
  const { a, b, coat } = ACCENTS[role];
  const icon = ICONS[ROLES[role].icon] ?? '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 300" preserveAspectRatio="xMidYMid slice" role="img" aria-hidden="true">
    <defs>
      <linearGradient id="bg-${role}" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="#05060a"/><stop offset=".52" stop-color="#0b0910"/><stop offset="1" stop-color="${b}"/>
      </linearGradient>
      <radialGradient id="moon-${role}" cx="50%" cy="50%" r="50%">
        <stop stop-color="${a}" stop-opacity=".9"/><stop offset="1" stop-color="${a}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="coat-${role}" x1="0" y1="0" x2="1" y2="1">
        <stop stop-color="${coat}"/><stop offset="1" stop-color="#08080a"/>
      </linearGradient>
      <linearGradient id="rim-${role}" x1="0" y1="0" x2="1" y2="0">
        <stop stop-color="${a}" stop-opacity=".75"/><stop offset=".5" stop-color="${a}" stop-opacity="0"/>
      </linearGradient>
      <filter id="grain-${role}">
        <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/>
        <feColorMatrix type="saturate" values="0"/>
        <feComponentTransfer><feFuncA type="table" tableValues="0 .12"/></feComponentTransfer>
      </filter>
    </defs>
    <rect width="480" height="300" fill="url(#bg-${role})"/>
    <circle cx="376" cy="66" r="64" fill="url(#moon-${role})"/>
    <circle cx="376" cy="64" r="27" fill="${a}" opacity=".16"/>
    <g fill="#06070b" opacity=".55">
      <path d="M0 300V196h22v-34h20v34h16v-66h26v66h18v-42h24v42h20v104z"/>
      <path d="M480 300V188h-24v-30h-20v30h-16v-72h-28v72h-18v-44h-24v44h-18v112z"/>
    </g>
    <g opacity=".55" transform="translate(120 0)">${scene}</g>
    <g transform="translate(120 0)">${figure}</g>
    <rect width="480" height="300" filter="url(#grain-${role})" opacity=".7"/>
    <g transform="translate(412 246) scale(1.45)" fill="none" stroke="${a}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" opacity=".5">${icon}</g>
    <rect x="5" y="5" width="470" height="290" fill="none" stroke="${a}" stroke-opacity=".34"/>
    <rect x="9" y="9" width="462" height="282" fill="none" stroke="${a}" stroke-opacity=".12"/>
  </svg>`;
}

function fedora(accent: string, hat: string, rim = true): string {
  return `<ellipse cx="120" cy="93" rx="52" ry="9" fill="${hat}"/>
    <path d="M83 93c2-28 15-43 37-43s35 15 37 43z" fill="${hat}"/>
    <path d="M88 84h64" stroke="${accent}" stroke-opacity=".65"/>
    ${rim ? `<path d="M78 94c18 8 66 8 84 0" stroke="${accent}" stroke-opacity=".3" fill="none"/>` : ''}`;
}

function bust(role: RoleId, skin = '#c49a7d', shirt = '#131416'): string {
  const { a } = ACCENTS[role];
  return `<path d="M24 300c0-59 41-94 96-94s96 35 96 94z" fill="url(#coat-${role})"/>
    <path d="M24 300c0-59 41-94 96-94s96 35 96 94z" fill="none" stroke="${a}" stroke-opacity=".18"/>
    <path d="M99 191h42l-4 48c-8 9-26 9-34 0z" fill="${shirt}"/>
    <path d="M104 200l16 28 16-28" fill="none" stroke="${a}" stroke-opacity=".4"/>
    <rect x="109" y="155" width="22" height="42" rx="8" fill="${skin}" opacity=".88"/>
    <ellipse cx="120" cy="123" rx="29" ry="35" fill="${skin}"/>
    <path d="M91 123c0-24 13-39 29-39s29 15 29 39c0 8-2 15-5 20-5-15-14-23-24-23s-19 8-24 23c-3-5-5-12-5-20z" fill="#211812" opacity=".55"/>`;
}

function eyes(accent: string, glow = false): string {
  return `<g fill="${glow ? accent : '#141014'}">
    <ellipse cx="107" cy="122" rx="3.6" ry="2.1"/><ellipse cx="133" cy="122" rx="3.6" ry="2.1"/>
  </g>
  <path d="M114 139h12" fill="none" stroke="#5b3f36" stroke-opacity=".6"/>`;
}

const ART: Record<RoleId, string> = {
  citizen: base(
    'citizen',
    `<path d="M0 218h20v-38h20v38h15v-62h28v62h17v-44h25v44h18v-70h30v70h22v-30h45v112H0z" fill="#07090d"/>
     <g fill="#d8b26a" opacity=".28"><rect x="42" y="168" width="5" height="8"/><rect x="55" y="168" width="5" height="8"/><rect x="86" y="166" width="5" height="8"/><rect x="106" y="166" width="5" height="8"/><rect x="142" y="160" width="5" height="8"/><rect x="160" y="160" width="5" height="8"/></g>
     <path d="M20 300V150m0 0h34m-34 0v1" stroke="#7f93a8" stroke-opacity=".45"/>
     <circle cx="37" cy="147" r="10" fill="#7f93a8" opacity=".2"/>
     <path d="M37 158v40" stroke="#7f93a8" stroke-opacity=".18"/>`,
    `${bust('citizen')}<path d="M88 300c0-40 12-58 32-58s32 18 32 58" fill="#20252b" opacity=".75"/>${fedora('#7f93a8', '#171c22')}<path d="M86 118c4-19 16-30 34-30s30 11 34 30" fill="none" stroke="#7f93a8" stroke-opacity=".25"/>${eyes('#7f93a8')}`,
  ),
  mafia: base(
    'mafia',
    `<path d="M0 220h25v-52h25v52h18v-80h30v80h20v-45h25v45h22v-62h32v62h20v-30h40v110H0z" fill="#080508"/>
     <path d="M160 300c0-42 12-60 32-60s32 18 32 60" fill="#09070a" opacity=".7"/>
     <path d="M164 194c0-28 10-44 28-44s28 16 28 44" fill="#0b0709"/>
     <path d="M152 230h30v40h-30z" fill="#060507" opacity=".7"/>
     <path d="M30 226h44v10H30zM182 226h44v10h-44z" fill="#c0273d" opacity=".25"/>`,
    `${bust('mafia')}${fedora('#c0273d', '#0d080a')}${eyes('#c0273d')}
     <path d="M60 300c12-22 30-32 58-32" fill="none" stroke="#c0273d" stroke-opacity=".35"/>
     <path d="M150 250l48-18 5 10-46 22z" fill="#171017"/><path d="M198 232l18-6 7 18-16 8z" fill="#2a1219" stroke="#c0273d" stroke-opacity=".4"/>
     <circle cx="74" cy="205" r="12" fill="#0b080a" opacity=".7"/>`,
  ),
  don: base(
    'don',
    `<path d="M0 210h240v90H0z" fill="#0a0704"/>
     <path d="M0 214h240" stroke="#d4af37" stroke-opacity=".35"/>
     <path d="M18 240h70v8H18zM150 240h70v8h-70z" fill="#d4af37" opacity=".2"/>
     <circle cx="206" cy="56" r="18" fill="none" stroke="#d4af37" stroke-opacity=".35"/>
     <path d="M206 42v28M192 56h28" stroke="#d4af37" stroke-opacity=".25"/>`,
    `${bust('don')}${fedora('#d4af37', '#0d0908')}${eyes('#d4af37')}
     <path d="M146 139c10 1 17 6 20 15" fill="none" stroke="#d4af37" stroke-opacity=".5"/>
     <path d="M166 150c8 2 13 7 14 14-7 1-13-4-14-14z" fill="#f2df9d" opacity=".8"/>
     <path d="M174 156c10 4 16 11 16 20-8 1-15-8-16-20z" fill="#d4af37" opacity=".18"/>
     <path d="M90 218l30 26 30-26" fill="none" stroke="#d4af37" stroke-opacity=".45"/>
     <circle cx="120" cy="256" r="9" fill="none" stroke="#d4af37" stroke-opacity=".5"/>`,
  ),
  sheriff: base(
    'sheriff',
    `<path d="M0 214h240v86H0z" fill="#070b0f"/>
     <path d="M14 300V112h4v188zm0-188h62" stroke="#77a4c9" stroke-opacity=".25"/>
     <path d="M52 124h38v28H52z" fill="#0c1218" stroke="#77a4c9" stroke-opacity=".3"/>
     <path d="M42 150l-20 38h50z" fill="#77a4c9" opacity=".12"/>
     <g stroke="#77a4c9" stroke-opacity=".25"><path d="M164 100l26 26M164 126l26-26"/></g>
     <circle cx="177" cy="113" r="30" fill="none" stroke="#77a4c9" stroke-opacity=".2"/>`,
    `${bust('sheriff')}${fedora('#77a4c9', '#101820')}${eyes('#77a4c9')}
     <path d="M146 206l10-14 10 14-10 14z" fill="#d9c179" stroke="#77a4c9" stroke-opacity=".4"/>
     <path d="M156 210v10" stroke="#d9c179"/>
     <path d="M80 300c6-36 22-52 40-52s34 16 40 52" fill="#1e2b36" opacity=".6"/>
     <path d="M72 246c-20 8-30 24-30 48" fill="none" stroke="#77a4c9" stroke-opacity=".3"/>`,
  ),
  doctor: base(
    'doctor',
    `<path d="M0 214h240v86H0z" fill="#07110c"/>
     <path d="M30 300V88h4v212" stroke="#8fb89a" stroke-opacity=".22"/>
     <path d="M12 92h40v18H12z" fill="#8fb89a" opacity=".12"/>
     <path d="M44 112l-22 58h44z" fill="#8fb89a" opacity=".12"/>
     <path d="M150 228l60-14v52l-60-14z" fill="#0a1710" stroke="#8fb89a" stroke-opacity=".28"/>
     <path d="M166 232h14v8h-14zM169 228h8v16h-8z" fill="#8fb89a" opacity=".55"/>
     <path d="M20 232h42v3H20zm0 8h30v3H20z" fill="#8fb89a" opacity=".25"/>`,
    `${bust('doctor', '#c9a58a', '#e2e8e1')}
     <path d="M91 215c0-20 13-32 29-32s29 12 29 32v85H91z" fill="#dbe4db"/>
     <path d="M120 215v85M102 184l18 24 18-24" fill="none" stroke="#8fb89a" stroke-opacity=".5"/>
     ${fedora('#8fb89a', '#24332a', false)}
     <path d="M95 102h50" stroke="#8fb89a" stroke-opacity=".4"/>
     ${eyes('#8fb89a')}
     <path d="M150 208c14 10 18 30 10 48-4 9-4 22 8 34" fill="none" stroke="#8fb89a" stroke-opacity=".5" stroke-width="2"/>
     <circle cx="168" cy="290" r="8" fill="none" stroke="#8fb89a" stroke-opacity=".5"/>
     <path d="M42 260l8-18 8 18-8 30z" fill="#cfe3d2" opacity=".6"/>`,
  ),
  harlot: base(
    'harlot',
    `<path d="M0 214h240v86H0z" fill="#0d0408"/>
     <path d="M150 70h76v104h-76z" fill="#1b0710" stroke="#d65b86" stroke-opacity=".4"/>
     <path d="M162 84h52v4h-52zm0 12h40v4h-40zm0 12h50v4h-50z" fill="#d65b86" opacity=".35"/>
     <path d="M20 300V96l30-18v222" stroke="#d65b86" stroke-opacity=".25"/>
     <path d="M30 120h28v50H30z" fill="#d65b86" opacity=".12"/>
     <path d="M78 260c22-4 30 8 26 22-12 2-22-6-26-22z" fill="#d65b86" opacity=".12"/>`,
    `${bust('harlot', '#d8a98f', '#4a1327')}
     <path d="M88 300c0-50 14-72 32-72s32 22 32 72" fill="#4a1327" opacity=".7"/>
     <path d="M88 208c8-16 18-22 32-22s24 6 32 22" fill="#d65b86" opacity=".22"/>
     <ellipse cx="120" cy="91" rx="47" ry="10" fill="#1c0b12"/>
     <path d="M74 91c8-36 22-54 46-54s38 18 46 54z" fill="#2b0e19"/>
     <path d="M78 96c14 26 70 26 84 0" fill="#d65b86" opacity=".2"/>
     ${eyes('#d65b86')}
     <path d="M148 136c14 1 20 8 18 18-8 1-15-7-18-18z" fill="#d65b86" opacity=".6"/>
     <path d="M164 152c12 8 16 20 10 32" fill="none" stroke="#d65b86" stroke-opacity=".25"/>
     <path d="M96 246l10-8 4 6-10 10z" fill="#e7c09c"/>`,
  ),
  maniac: base(
    'maniac',
    `<path d="M0 214h240v86H0z" fill="#0a0304"/>
     <path d="M0 92h240M0 136h240M0 180h240M64 60v240M150 60v240" stroke="#ff3b3b" stroke-opacity=".08"/>
     <path d="M170 60l22 18-10 6 14 18-34 4z" fill="#ff3b3b" opacity=".12"/>
     <path d="M28 242c26-10 48-4 60 16" fill="none" stroke="#ff3b3b" stroke-opacity=".18"/>
     <g fill="#ff3b3b" opacity=".2"><circle cx="198" cy="112" r="3"/><circle cx="214" cy="128" r="2"/><circle cx="188" cy="136" r="4"/></g>`,
    `${bust('maniac', '#b98972', '#181014')}
     <path d="M78 300c0-46 16-70 42-70s42 24 42 70" fill="#181014" opacity=".8"/>
     <path d="M78 122c0-42 18-66 42-66s42 24 42 66c0 20-8 34-20 42l-22-22-22 22c-12-8-20-22-20-42z" fill="#1b1115"/>
     <path d="M88 112l24 18-10 8-20-18zM152 112l-24 18 10 8 20-18z" fill="#e9ded0" opacity=".8"/>
     <g fill="#ff3b3b"><circle cx="108" cy="124" r="4"/><circle cx="132" cy="124" r="4"/><animate attributeName="opacity" values=".5;1;.5" dur="2.4s" repeatCount="indefinite"/></g>
     <path d="M105 146c8 6 22 6 30 0" fill="none" stroke="#5b2b30"/>
     <path d="M151 236l40-18 5 12-38 22z" fill="#d9d2c3" opacity=".85"/>
     <path d="M156 242l10 22" stroke="#571016" stroke-width="4"/>
     <path d="M70 300c0-26 8-44 20-54" fill="none" stroke="#ff3b3b" stroke-opacity=".2"/>`,
  ),
  lawyer: base(
    'lawyer',
    `<path d="M0 214h240v86H0z" fill="#0b0904"/>
     <path d="M22 300V96h18v204M200 300V96h18v204" stroke="#c9a85c" stroke-opacity=".22"/>
     <path d="M40 96h160M40 86h160" stroke="#c9a85c" stroke-opacity=".18"/>
     <g transform="translate(156 92)" fill="none" stroke="#c9a85c" stroke-opacity=".38">
       <path d="M16 0v42M0 12h32M0 12l-8 16h16zM32 12l-8 16h16zM16 44l-8 8h16z"/>
     </g>
     <path d="M28 236h44v4H28zm0 10h32v4H28z" fill="#c9a85c" opacity=".2"/>`,
    `${bust('lawyer', '#c9a18a', '#17181d')}
     <path d="M66 300c4-38 24-60 54-60s50 22 54 60" fill="#1d1e24"/>
     <path d="M120 190l-18 28 18 16 18-16z" fill="#c9a85c" opacity=".55"/>
     ${fedora('#c9a85c', '#111216', false)}
     ${eyes('#c9a85c')}
     <path d="M150 224h52v58h-52z" fill="#1a1710" stroke="#c9a85c" stroke-opacity=".5"/>
     <path d="M158 214h26v10h-26z" fill="#c9a85c" opacity=".35"/>
     <path d="M88 208l-6 34h18l-2-34z" fill="#121216"/>
     <path d="M92 214h12" stroke="#c9a85c" stroke-opacity=".5"/>`,
  ),
  bodyguard: base(
    'bodyguard',
    `<path d="M0 214h240v86H0z" fill="#060a0d"/>
     <path d="M18 300V116h6v184M216 300V116h-6v184" stroke="#8fa7bd" stroke-opacity=".22"/>
     <path d="M18 120h204" stroke="#8fa7bd" stroke-opacity=".14"/>
     <path d="M30 300c0-44 20-68 44-74M210 300c0-44-20-68-44-74" fill="none" stroke="#8fa7bd" stroke-opacity=".2"/>
     <path d="M24 226l30-16 30 16v50l-30 22-30-22z" fill="#0d151d" stroke="#8fa7bd" stroke-opacity=".26"/>
     <path d="M54 226v38" stroke="#8fa7bd" stroke-opacity=".4"/>`,
    `${bust('bodyguard', '#b98b74', '#111820')}
     <path d="M52 300c0-52 26-82 68-82s68 30 68 82" fill="#1c232b"/>
     <path d="M84 206h72l-8 70H92z" fill="#111820"/>
     <path d="M120 206v70" stroke="#8fa7bd" stroke-opacity=".25"/>
     ${fedora('#8fa7bd', '#0f141a', false)}
     ${eyes('#8fa7bd')}
     <path d="M146 116c14 0 22 10 20 22" fill="none" stroke="#8fa7bd" stroke-opacity=".35"/>
     <circle cx="168" cy="140" r="4" fill="#8fa7bd" opacity=".6"/>
     <path d="M169 140c8 0 12 6 12 14" fill="none" stroke="#8fa7bd" stroke-opacity=".25"/>`,
  ),
  mayor: base(
    'mayor',
    `<path d="M0 214h240v86H0z" fill="#0b0802"/>
     <path d="M20 300V150h28v150M70 300V150h28v150M142 300V150h28v150M192 300V150h28v150" stroke="#e0b94f" stroke-opacity=".15"/>
     <path d="M10 150h220l-22-24H32z" fill="#0e0b04" stroke="#e0b94f" stroke-opacity=".25"/>
     <circle cx="120" cy="72" r="30" fill="none" stroke="#e0b94f" stroke-opacity=".28"/>
     <path d="M120 42v60M90 72h60" stroke="#e0b94f" stroke-opacity=".14"/>
     <path d="M28 236h56v4H28zm128 0h56v4h-56z" fill="#e0b94f" opacity=".2"/>`,
    `${bust('mayor', '#c9a184', '#1e1711')}
     <path d="M92 50h56v42H92z" fill="#151008" stroke="#e0b94f" stroke-opacity=".45"/>
     <ellipse cx="120" cy="92" rx="54" ry="9" fill="#0f0d0a"/>
     <path d="M80 48h80" stroke="#e0b94f" stroke-opacity=".4"/>
     ${eyes('#e0b94f')}
     <path d="M74 212c18-18 34-26 46-26s28 8 46 26l-8 18H82z" fill="#e0b94f" opacity=".7"/>
     <path d="M66 246l-8 54h124l-8-54" fill="#1e1711" opacity=".5"/>
     <path d="M120 220v44" stroke="#e0b94f" stroke-opacity=".45"/>`,
  ),
  jester: base(
    'jester',
    `<path d="M0 214h240v86H0z" fill="#0b0410"/>
     <path d="M30 300c40-16 80-16 120 0s60 16 60 0" fill="none" stroke="#c07ad6" stroke-opacity=".2"/>
     <g fill="#c07ad6" opacity=".25"><circle cx="42" cy="84" r="3"/><circle cx="210" cy="116" r="2"/><circle cx="62" cy="132" r="2"/><circle cx="190" cy="64" r="4"/></g>
     <g transform="translate(34 210) rotate(-14)" fill="#1a0a20" stroke="#c07ad6" stroke-opacity=".4">
       <rect width="28" height="40" rx="2"/><path d="M14 8l4 8-4 8-4-8z" fill="#c07ad6" opacity=".5"/>
     </g>
     <g transform="translate(188 220) rotate(12)" fill="#1a0a20" stroke="#c07ad6" stroke-opacity=".4">
       <rect width="28" height="40" rx="2"/><path d="M14 8l4 8-4 8-4-8z" fill="#c07ad6" opacity=".5"/>
     </g>
     <path d="M20 250c30-20 60 20 90 0s60 20 90 0" fill="none" stroke="#c07ad6" stroke-opacity=".18"/>`,
    `${bust('jester', '#d3a489', '#2a1230')}
     <path d="M78 300c0-42 18-66 42-66s42 24 42 66" fill="#241326"/>
     <path d="M92 42l-16 34 22-6 10 24 12-24 22 6-16-34-17 10z" fill="#241326" stroke="#c07ad6" stroke-opacity=".4"/>
     <path d="M78 122c0-40 18-64 42-64s42 24 42 64c0 24-18 42-42 42s-42-18-42-42z" fill="#e9e0cf"/>
     <path d="M86 118l26 12-10 10-20-12zM154 118l-26 12 10 10 20-12z" fill="#2a1230"/>
     <g fill="#c07ad6"><circle cx="108" cy="126" r="4"/><circle cx="132" cy="126" r="4"/></g>
     <path d="M104 150c10 8 22 8 32 0" fill="none" stroke="#6b2b4a"/>
     <path d="M80 220l40 24 40-24" fill="none" stroke="#c07ad6" stroke-opacity=".4"/>
     <circle cx="166" cy="250" r="10" fill="#c07ad6" opacity=".45"/><path d="M166 260v12" stroke="#c07ad6" stroke-opacity=".5"/>`,
  ),
};

export function roleArt(role: RoleId): string {
  return ART[role];
}

const AVATAR_ACCENTS = [
  ['#9fb3c8', '#1b2632', '#242d36'],
  ['#c85b6d', '#2a0d14', '#27161b'],
  ['#d1ae63', '#2b2210', '#2a251d'],
  ['#93b39b', '#12241a', '#22322a'],
  ['#b78bc7', '#24102b', '#2b1d31'],
  ['#c98f6b', '#2c1710', '#2e241e'],
  ['#7fa7b8', '#0f222a', '#1e2c33'],
  ['#c2c2c2', '#1b1b1b', '#252525'],
  ['#d77e5b', '#32140c', '#33231d'],
  ['#8d9bc4', '#151a2d', '#23283a'],
] as const;

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function avatarArt(seed: string): string {
  const hash = hashString(seed);
  const variant = hash % 10;
  const [accent, bg, coat] = AVATAR_ACCENTS[variant];
  const hatType = variant % 4;
  const woman = variant === 1 || variant === 4;
  const skin = ['#c79b7e', '#b9886d', '#d2a689', '#a97960'][variant % 4];
  const id = `av${variant}-${hash % 997}`;
  const hat =
    hatType === 0
      ? `<ellipse cx="60" cy="62" rx="40" ry="7" fill="#11151a"/><path d="M30 62c2-22 12-34 30-34s28 12 30 34z" fill="#11151a"/>`
      : hatType === 1
        ? `<path d="M22 64c2-28 14-44 38-44s36 16 38 44z" fill="#11151a"/><ellipse cx="60" cy="64" rx="44" ry="8" fill="#11151a"/>`
        : hatType === 2
          ? `<ellipse cx="60" cy="62" rx="38" ry="7" fill="#11151a"/><path d="M36 62V34h48v28z" fill="#11151a"/>`
          : `<path d="M26 60c8-24 24-36 34-36s26 12 34 36z" fill="${coat}"/>`;
  const hair = woman
    ? `<path d="M24 118c-4-48 10-82 36-82s40 34 36 82c-8-8-12-28-12-42-6 14-12 20-24 20s-18-6-24-20c0 14-4 34-12 42z" fill="#1a1112"/>`
    : '';
  const veil = woman ? `<path d="M18 86c18 26 66 26 84 0" fill="${accent}" opacity=".18"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="ab-${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#06070a"/><stop offset="1" stop-color="${bg}"/></linearGradient>
      <linearGradient id="ac-${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${coat}"/><stop offset="1" stop-color="#0a0a0c"/></linearGradient>
      <radialGradient id="ag-${id}" cx="50%" cy="34%" r="62%"><stop stop-color="${accent}" stop-opacity=".28"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="160" height="140" fill="url(#ab-${id})"/>
    <rect width="160" height="140" fill="url(#ag-${id})"/>
    <g transform="translate(20 0)">
      <circle cx="90" cy="30" r="20" fill="${accent}" opacity=".1"/>
      <path d="M0 112h16v-18h12v18h10v-28h14v28h8v-14h14v14h10v-24h14v24h12v28H0z" fill="#05060a" opacity=".7"/>
      <path d="M12 140c0-32 18-52 48-52s48 20 48 52z" fill="url(#ac-${id})"/>
      <path d="M12 140c0-32 18-52 48-52s48 20 48 52z" fill="none" stroke="${accent}" stroke-opacity=".16"/>
      <rect x="54" y="88" width="12" height="20" fill="${skin}" opacity=".8"/>
      <ellipse cx="60" cy="68" rx="22" ry="27" fill="${skin}"/>
      ${hair}
      ${hat}
      ${veil}
      <g fill="#141014"><ellipse cx="51" cy="73" rx="2.8" ry="1.9"/><ellipse cx="69" cy="73" rx="2.8" ry="1.9"/></g>
      <path d="M52 84h16" fill="none" stroke="#66463b" stroke-opacity=".55"/>
    </g>
    <rect x="1" y="1" width="158" height="138" fill="none" stroke="${accent}" stroke-opacity=".18"/>
  </svg>`;
}
