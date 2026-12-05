export type RoleId =
  | 'citizen'
  | 'mafia'
  | 'don'
  | 'consigliere'
  | 'blackmailer'
  | 'sheriff'
  | 'sergeant'
  | 'doctor'
  | 'nurse'
  | 'harlot'
  | 'bodyguard'
  | 'vigilante'
  | 'hunter'
  | 'lawyer'
  | 'mayor'
  | 'maniac'
  | 'jester';

export type Team = 'city' | 'mafia' | 'maniac' | 'jester';
export type Mode = 'local' | 'online';

export type Phase =
  | 'lobby'
  | 'deal'
  | 'night'
  | 'morning'
  | 'day'
  | 'vote'
  | 'verdict'
  | 'ended';

export type NightStepKey =
  | 'harlot'
  | 'bodyguard'
  | 'mafia'
  | 'donCheck'
  | 'consigliere'
  | 'blackmailer'
  | 'doctor'
  | 'lawyer'
  | 'sheriff'
  | 'vigilante'
  | 'hunter'
  | 'maniac';

export type PlayerKind = 'online' | 'guest' | 'bot' | 'local';
export type LogKind = 'system' | 'night' | 'day' | 'vote' | 'death' | 'win';
export type VoteTarget = string | 'skip';

export interface RoleDef {
  id: RoleId;
  name: string;
  team: Team;
  teamLabel: string;
  tagline: string;
  description: string;
  voice: string;
  icon: string;
  unique: boolean;
}

export interface Player {
  id: string;
  name: string;
  role: RoleId | null;
  alive: boolean;
  connected: boolean;
  kind: PlayerKind;
  joinedAt: number;
  deathCause: string | null;
  deathNight: number | null;
  deathDay: number | null;
}

export interface CheckRecord {
  night: number;
  actorId: string;
  kind: 'sheriff' | 'don' | 'consigliere';
  targetId: string;
  result: 'mafia' | 'clean' | 'sheriff' | 'not-sheriff' | 'blocked' | 'exact';
  role?: RoleId | null;
}

export interface NightPicks {
  harlot: string | null;
  bodyguard: string | null;
  mafia: string | null;
  donCheck: string | null;
  consigliere: string | null;
  blackmailer: string | null;
  doctor: string | null;
  lawyer: string | null;
  sheriff: string | null;
  vigilante: string | null;
  hunter: string | null;
  maniac: string | null;
}

export interface NightOutcome {
  blockedId: string | null;
  savedId: string | null;
  deaths: { id: string; cause: 'mafia' | 'maniac' | 'bodyguard' | 'vigilante' | 'hunter' }[];
  donCheck: { targetId: string; result: CheckRecord['result'] } | null;
  sheriffCheck: { targetId: string; result: CheckRecord['result'] } | null;
  consigliereCheck: { targetId: string; role: RoleId | null } | null;
  bodyguardTarget: string | null;
  bodyguardSavedId: string | null;
  lawyerTarget: string | null;
  blackmailedId: string | null;
  hunterTarget: string | null;
}

export interface VoteResult {
  counts: Record<string, number>;
  lynchedId: string | null;
  tie: boolean;
  abstained: number;
  voters: Record<string, VoteTarget>;
  savedByLawyer?: string | null;
}

export interface LogEntry {
  id: number;
  at: number;
  text: string;
  secret: boolean;
  kind: LogKind;
}

export interface TimerState {
  kind: 'day' | 'vote';
  endsAt: number;
  remaining: number;
  running: boolean;
  duration: number;
}

export interface Setup {
  mafia: number;
  don: boolean;
  consigliere: boolean;
  blackmailer: boolean;
  sheriff: boolean;
  sergeant: boolean;
  doctor: boolean;
  nurse: boolean;
  harlot: boolean;
  bodyguard: boolean;
  vigilante: boolean;
  hunter: boolean;
  lawyer: boolean;
  mayor: boolean;
  maniac: boolean;
  jester: boolean;
}

export interface Settings {
  discussionSeconds: number;
  voteSeconds: number;
  autoAdvance: boolean;
}

export interface GameState {
  version: 1;
  mode: Mode;
  code: string | null;
  hostName: string;
  phase: Phase;
  night: number;
  day: number;
  players: Player[];
  setup: Setup;
  settings: Settings;
  nightStep: NightStepKey | null;
  picks: NightPicks;
  outcome: NightOutcome | null;
  checks: CheckRecord[];
  votes: Record<string, VoteTarget>;
  voteClosed: boolean;
  voteResult: VoteResult | null;
  verdictApplied: boolean;
  lastNightDeaths: string[];
  lastLynch: string | null;
  winner: Team | null;
  dealOrder: string[];
  dealIndex: number;
  log: LogEntry[];
  timer: TimerState | null;
  lastDoctorTarget: string | null;
  lastDoctorNight: number;
  lawyerUsed: boolean;
  lawyerShield: string | null;
  blackmailedId: string | null;
  vigilanteShots: number;
  hunterMark: string | null;
  startedAt: number | null;
}

export interface PublicPlayer {
  id: string;
  name: string;
  alive: boolean;
  connected: boolean;
  kind: PlayerKind;
  role: RoleId | null;
  deathCause: string | null;
  deathNight: number | null;
  deathDay: number | null;
}

export interface SelfView {
  id: string;
  name: string;
  role: RoleId;
  alive: boolean;
  deathCause: string | null;
  teammates: { id: string; name: string; alive: boolean }[];
  checks: CheckRecord[];
  action: ActionView | null;
  votedFor: VoteTarget | null;
  blackmailed: boolean;
}

export interface ActionView {
  kind: 'night' | 'vote';
  key?: NightStepKey;
  title: string;
  hint: string;
  targets: string[];
  selected: string | null;
}

export interface ClientVoteView {
  closed: boolean;
  counts: Record<string, number>;
  voted: string[];
  total: number;
  result: VoteResult | null;
}

export interface ClientView {
  serverTime: number;
  code: string | null;
  hostName: string;
  mode: Mode;
  phase: Phase;
  night: number;
  day: number;
  winner: Team | null;
  players: PublicPlayer[];
  step: { key: NightStepKey; actorName: string } | null;
  lastNightDeaths: { id: string; name: string; role: RoleId | null; cause: string | null }[];
  lastLynch: { id: string; name: string; role: RoleId | null } | null;
  vote: ClientVoteView;
  verdictApplied: boolean;
  timer: TimerState | null;
  log: LogEntry[];
  self: SelfView | null;
  spectator: boolean;
  settings: { autoAdvance: boolean };
}

export type PeerMessage =
  | { type: 'hello'; name: string; playerId?: string | null }
  | { type: 'welcome'; playerId: string; spectator: boolean; state: ClientView }
  | { type: 'state'; state: ClientView }
  | { type: 'action'; action: 'target'; targetId: string }
  | { type: 'action'; action: 'vote'; targetId: VoteTarget }
  | { type: 'voice'; on: boolean }
  | { type: 'error'; message: string }
  | { type: 'kicked' };
