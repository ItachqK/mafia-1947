import type { RoleId } from '../game/types';

/**
 * Portraits are public-domain photographs from Wikimedia Commons
 * (see docs/PHOTO-CREDITS.md). Each role card shows a real period face
 * inside a burgundy/gold frame; per-file crop position keeps heads in frame.
 */

const ROLE_PHOTO: Record<RoleId, string> = {
  citizen: 'center 28%',
  mafia: '24% 34%',
  don: 'center 18%',
  sheriff: 'center 24%',
  doctor: 'center 26%',
  harlot: 'center 24%',
  maniac: '22% 30%',
  lawyer: 'center 26%',
  bodyguard: 'center 22%',
  mayor: 'center 20%',
  jester: 'center 30%',
  consigliere: '70% 32%',
  blackmailer: 'center 18%',
  sergeant: 'center 12%',
  nurse: '28% 22%',
  vigilante: '18% 16%',
  hunter: 'center 22%',
};

export function rolePhoto(role: RoleId): string {
  return `./portraits/role-${role}.jpg`;
}

export function roleArt(role: RoleId): string {
  return `<img class="role-photo-img" src="${rolePhoto(role)}" alt="" loading="eager"
    style="object-position:${ROLE_PHOTO[role]}">`;
}

/**
 * Seat faces: every public-domain portrait in the archive, one face per seat.
 * Positions are stable for host and clients because both render the same
 * player order; the offset makes every table get a different arrangement.
 */
const FACES: { file: string; pos: string }[] = [
  { file: 'avatar-01', pos: 'center 10%' },
  { file: 'avatar-05', pos: 'center 28%' },
  { file: 'role-citizen', pos: 'center 26%' },
  { file: 'role-bodyguard', pos: 'center 20%' },
  { file: 'role-lawyer', pos: 'center 26%' },
  { file: 'role-sheriff', pos: 'center 22%' },
  { file: 'role-doctor', pos: 'center 26%' },
  { file: 'role-mayor', pos: 'center 18%' },
  { file: 'role-hunter', pos: 'center 22%' },
  { file: 'role-sergeant', pos: 'center 12%' },
  { file: 'role-consigliere', pos: '70% 32%' },
  { file: 'role-mafia', pos: '24% 34%' },
  { file: 'role-maniac', pos: '22% 30%' },
  { file: 'role-don', pos: 'center 18%' },
  { file: 'role-harlot', pos: 'center 24%' },
  { file: 'role-blackmailer', pos: 'center 16%' },
  { file: 'role-nurse', pos: '28% 22%' },
  { file: 'role-vigilante', pos: '18% 16%' },
  { file: 'role-jester', pos: 'center 30%' },
];

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function faceArt(file: string, pos: string): string {
  return `<img class="role-photo-img" src="./portraits/${file}.jpg" alt="" loading="lazy"
    style="object-position:${pos}">`;
}

/**
 * Face for a seat at `index` around a table whose player ids are `seats`.
 * Unique per index (modulo pool size) and shifted by a hash of the table,
 * so every game starts with a different arrangement.
 */
export function seatFace(seats: string[], index: number): string {
  const offset = seats.length > 0 ? hashString(seats.join('|')) : 0;
  const face = FACES[(index + offset) % FACES.length];
  return faceArt(face.file, face.pos);
}

/** Single-face fallback (target lists, dossiers): stable per seed. */
export function avatarArt(seed: string): string {
  const face = FACES[hashString(seed) % FACES.length];
  return faceArt(face.file, face.pos);
}
