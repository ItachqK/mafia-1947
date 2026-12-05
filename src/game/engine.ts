import type {
  ActionView,
  CheckRecord,
  ClientView,
  GameState,
  LogKind,
  Mode,
  NightOutcome,
  NightPicks,
  NightStepKey,
  Player,
  PlayerKind,
  PublicPlayer,
  RoleId,
  SelfView,
  Setup,
  Team,
  TimerState,
  VoteResult,
  VoteTarget,
} from './types';
import {
  isMafiaRole,
  roleName,
  ROLES,
  STEP_META,
  STEP_ROLE,
  teamLabel,
} from './roles';

let idSeq = 0;
let logSeq = 0;

function uid(prefix: string): string {
  idSeq += 1;
  return `${prefix}${Date.now().toString(36)}${idSeq.toString(36)}${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function emptyPicks(): NightPicks {
  return {
    harlot: null,
    bodyguard: null,
    mafia: null,
    donCheck: null,
    consigliere: null,
    blackmailer: null,
    doctor: null,
    lawyer: null,
    sheriff: null,
    vigilante: null,
    hunter: null,
    maniac: null,
  };
}

export function presetFor(count: number): Setup {
  const base: Setup = {
    mafia: 2,
    don: true,
    consigliere: false,
    blackmailer: false,
    sheriff: true,
    sergeant: false,
    doctor: true,
    nurse: false,
    harlot: false,
    bodyguard: false,
    vigilante: false,
    hunter: false,
    lawyer: false,
    mayor: false,
    maniac: false,
    jester: false,
  };
  if (count <= 5) return { ...base, mafia: 1 };
  if (count <= 7) return { ...base, mafia: 2 };
  if (count <= 10) return { ...base, mafia: 3, harlot: true };
  if (count <= 12) return { ...base, mafia: 4, harlot: true };
  return { ...base, mafia: 5, harlot: true, maniac: true };
}

export function createState(mode: Mode, code: string | null, hostName = 'Ведущий'): GameState {
  const state: GameState = {
    version: 1,
    mode,
    code,
    hostName,
    phase: 'lobby',
    night: 0,
    day: 0,
    players: [],
    setup: presetFor(10),
    settings: { discussionSeconds: 180, voteSeconds: 120, autoAdvance: true },
    nightStep: null,
    picks: emptyPicks(),
    outcome: null,
    checks: [],
    votes: {},
    voteClosed: false,
    voteResult: null,
    verdictApplied: false,
    lastNightDeaths: [],
    lastLynch: null,
    winner: null,
    dealOrder: [],
    dealIndex: 0,
    log: [],
    timer: null,
    lastDoctorTarget: null,
    lastDoctorNight: 0,
    lawyerUsed: false,
    lawyerShield: null,
    blackmailedId: null,
    vigilanteShots: 0,
    hunterMark: null,
    startedAt: null,
  };
  addLog(
    state,
    mode === 'online'
      ? `Дело ${code} открыто. Комната ждёт игроков.`
      : 'Архив открыт. Новая партия на одном устройстве.',
    false,
    'system',
  );
  return state;
}

export function addLog(
  state: GameState,
  text: string,
  secret = false,
  kind: LogKind = 'system',
): void {
  logSeq += 1;
  state.log.push({ id: logSeq, at: Date.now(), text, secret, kind });
  if (state.log.length > 400) state.log.splice(0, state.log.length - 400);
}

export function teamName(team: Team): string {
  return teamLabel(team);
}

export function normalizeName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
}

export function uniqueName(state: GameState, raw: string, ignoreId?: string): string {
  const base = normalizeName(raw) || 'Игрок';
  let name = base;
  let n = 2;
  const taken = new Set(
    state.players.filter((p) => p.id !== ignoreId).map((p) => p.name.toLowerCase()),
  );
  while (taken.has(name.toLowerCase())) {
    name = `${base} ${n}`;
    n += 1;
  }
  return name;
}

export function addPlayer(
  state: GameState,
  rawName: string,
  kind: PlayerKind,
): Player | null {
  if (state.players.length >= 15) return null;
  const name = uniqueName(state, rawName);
  const player: Player = {
    id: uid('p'),
    name,
    role: null,
    alive: true,
    connected: kind === 'online' || kind === 'local',
    kind,
    joinedAt: Date.now(),
    deathCause: null,
    deathNight: null,
    deathDay: null,
  };
  state.players.push(player);
  return player;
}

export function removePlayer(state: GameState, playerId: string): void {
  state.players = state.players.filter((p) => p.id !== playerId);
  delete state.votes[playerId];
  state.dealOrder = state.dealOrder.filter((id) => id !== playerId);
  if (state.dealIndex > state.players.length) state.dealIndex = state.players.length;
}

export function alivePlayers(state: GameState): Player[] {
  return state.players.filter((p) => p.alive);
}

export function findPlayer(state: GameState, id: string | null): Player | null {
  if (!id) return null;
  return state.players.find((p) => p.id === id) ?? null;
}

export function playerName(state: GameState, id: string | null): string {
  return findPlayer(state, id)?.name ?? '—';
}

export function roleCounts(state: GameState): Record<RoleId, number> {
  const total = state.players.length;
  const mafiaTeam = state.setup.mafia;
  const plainMafia = Math.max(
    0,
    mafiaTeam - (state.setup.don ? 1 : 0) - (state.setup.consigliere ? 1 : 0) - (state.setup.blackmailer ? 1 : 0),
  );
  const specials =
    (state.setup.sheriff ? 1 : 0) +
    (state.setup.sergeant ? 1 : 0) +
    (state.setup.doctor ? 1 : 0) +
    (state.setup.nurse ? 1 : 0) +
    (state.setup.harlot ? 1 : 0) +
    (state.setup.maniac ? 1 : 0) +
    (state.setup.lawyer ? 1 : 0) +
    (state.setup.bodyguard ? 1 : 0) +
    (state.setup.vigilante ? 1 : 0) +
    (state.setup.hunter ? 1 : 0) +
    (state.setup.mayor ? 1 : 0) +
    (state.setup.jester ? 1 : 0);
  const citizens = Math.max(0, total - mafiaTeam - specials);
  return {
    citizen: citizens,
    mafia: plainMafia,
    don: state.setup.don ? 1 : 0,
    consigliere: state.setup.consigliere ? 1 : 0,
    blackmailer: state.setup.blackmailer ? 1 : 0,
    sheriff: state.setup.sheriff ? 1 : 0,
    sergeant: state.setup.sergeant ? 1 : 0,
    doctor: state.setup.doctor ? 1 : 0,
    nurse: state.setup.nurse ? 1 : 0,
    harlot: state.setup.harlot ? 1 : 0,
    bodyguard: state.setup.bodyguard ? 1 : 0,
    vigilante: state.setup.vigilante ? 1 : 0,
    hunter: state.setup.hunter ? 1 : 0,
    lawyer: state.setup.lawyer ? 1 : 0,
    mayor: state.setup.mayor ? 1 : 0,
    maniac: state.setup.maniac ? 1 : 0,
    jester: state.setup.jester ? 1 : 0,
  };
}

export function setupTotal(state: GameState): number {
  const counts = roleCounts(state);
  return Object.values(counts).reduce((sum, n) => sum + n, 0);
}

export function validateSetup(state: GameState): string | null {
  const total = state.players.length;
  if (state.phase !== 'lobby') return null;
  if (total < 5) return 'За столом должно быть хотя бы 5 игроков.';
  if (total > 15) return 'Больше 15 игроков игра не поддерживает.';
  if (state.setup.mafia < 1) return 'Нужен хотя бы один мафиози.';
  if (state.setup.mafia >= total - state.setup.mafia) {
    return 'Мафии должно быть меньше, чем остальных за столом.';
  }
  const mafiaSpecials =
    (state.setup.don ? 1 : 0) + (state.setup.consigliere ? 1 : 0) + (state.setup.blackmailer ? 1 : 0);
  if (mafiaSpecials > state.setup.mafia) {
    return 'Дон, консильере и шантажист должны входить в число мафии — увеличьте количество мафиози.';
  }
  if (setupTotal(state) !== total) return 'Расклад ролей не сходится с числом игроков.';
  return null;
}

export function applyPreset(state: GameState, count: number): void {
  state.setup = presetFor(count);
}

export function assignRoles(state: GameState): void {
  const counts = roleCounts(state);
  const bag: RoleId[] = [];
  for (const role of [
    'don',
    'mafia',
    'consigliere',
    'blackmailer',
    'sheriff',
    'sergeant',
    'doctor',
    'nurse',
    'harlot',
    'bodyguard',
    'vigilante',
    'hunter',
    'lawyer',
    'mayor',
    'maniac',
    'jester',
  ] as RoleId[]) {
    const n = counts[role] ?? 0;
    for (let i = 0; i < n; i += 1) bag.push(role);
  }
  for (let i = 0; i < counts.citizen; i += 1) bag.push('citizen');
  if (bag.length !== state.players.length) {
    throw new Error('Расклад не совпадает с числом игроков');
  }
  const shuffled = shuffle(bag);
  state.players.forEach((player, index) => {
    player.role = shuffled[index];
    player.alive = true;
    player.deathCause = null;
    player.deathNight = null;
    player.deathDay = null;
  });
  state.checks = [];
  state.dealOrder = shuffle(state.players.map((p) => p.id));
  state.dealIndex = 0;
  state.startedAt = Date.now();
  state.night = 0;
  state.day = 0;
  state.winner = null;
  state.nightStep = null;
  state.outcome = null;
  state.votes = {};
  state.voteClosed = false;
  state.voteResult = null;
  state.verdictApplied = false;
  state.lastNightDeaths = [];
  state.lastLynch = null;
  state.lastDoctorTarget = null;
  state.lastDoctorNight = 0;
  state.lawyerUsed = false;
  state.lawyerShield = null;
  state.blackmailedId = null;
  state.vigilanteShots = state.setup.vigilante ? 2 : 0;
  state.hunterMark = null;
  state.dealIndex = 0;
  addLog(state, `Партия началась. За столом ${state.players.length}.`, false, 'system');
  const composition = (Object.entries(counts) as [RoleId, number][])
    .filter(([, n]) => n > 0)
    .map(([role, n]) => `${n} ${roleName(role).toLowerCase()}`)
    .join(', ');
  addLog(state, `Расклад: ${composition}.`, true, 'system');
  if (state.mode === 'local') {
    state.phase = 'deal';
    addLog(state, 'Роли розданы. Передавайте устройство по очереди.', true, 'system');
  } else {
    startNight(state);
  }
}

export function startNight(state: GameState): void {
  if (state.phase === 'ended') return;
  state.night += 1;
  state.phase = 'night';
  state.nightStep = null;
  state.picks = emptyPicks();
  state.outcome = null;
  state.votes = {};
  state.voteClosed = false;
  state.voteResult = null;
  state.verdictApplied = false;
  state.lastNightDeaths = [];
  state.lastLynch = null;
  state.lawyerShield = null;
  state.blackmailedId = null;
  state.timer = null;
  addLog(state, `Ночь ${state.night}. Город засыпает.`, false, 'night');
  state.nightStep = firstStep(state);
}

function hasAliveRole(state: GameState, role: RoleId): boolean {
  return state.players.some((p) => p.alive && p.role === role);
}

function hasEitherAlive(state: GameState, first: RoleId, second: RoleId): boolean {
  return hasAliveRole(state, first) || hasAliveRole(state, second);
}

export function nightSteps(state: GameState): NightStepKey[] {
  const steps: NightStepKey[] = [];
  if (hasAliveRole(state, 'harlot')) steps.push('harlot');
  if (hasAliveRole(state, 'bodyguard')) steps.push('bodyguard');
  if (state.players.some((p) => p.alive && isMafiaRole(p.role))) steps.push('mafia');
  if (hasAliveRole(state, 'don')) steps.push('donCheck');
  if (hasAliveRole(state, 'consigliere')) steps.push('consigliere');
  if (hasAliveRole(state, 'blackmailer')) steps.push('blackmailer');
  if (hasEitherAlive(state, 'doctor', 'nurse')) steps.push('doctor');
  if (hasAliveRole(state, 'lawyer') && !state.lawyerUsed) steps.push('lawyer');
  if (hasEitherAlive(state, 'sheriff', 'sergeant')) steps.push('sheriff');
  if (hasAliveRole(state, 'vigilante') && state.vigilanteShots > 0) steps.push('vigilante');
  if (hasAliveRole(state, 'hunter')) steps.push('hunter');
  if (hasAliveRole(state, 'maniac')) steps.push('maniac');
  return steps;
}

function actorByRole(state: GameState, role: RoleId): Player | null {
  return state.players.find((p) => p.alive && p.role === role) ?? null;
}

export function actorForStep(state: GameState, key: NightStepKey): Player | null {
  if (key === 'mafia') {
    return (
      actorByRole(state, 'don') ??
      actorByRole(state, 'consigliere') ??
      actorByRole(state, 'blackmailer') ??
      actorByRole(state, 'mafia')
    );
  }
  if (key === 'doctor') {
    return actorByRole(state, 'doctor') ?? actorByRole(state, 'nurse');
  }
  if (key === 'sheriff') {
    return actorByRole(state, 'sheriff') ?? actorByRole(state, 'sergeant');
  }
  return actorByRole(state, STEP_ROLE[key]);
}

export function currentActor(state: GameState): Player | null {
  if (state.phase !== 'night' || !state.nightStep) return null;
  return actorForStep(state, state.nightStep);
}

function firstStep(state: GameState): NightStepKey | null {
  for (const key of nightSteps(state)) {
    if (actorForStep(state, key)) return key;
  }
  return null;
}

export function targetsForStep(state: GameState, key: NightStepKey): Player[] {
  const actor = actorForStep(state, key);
  if (!actor) return [];
  const alive = alivePlayers(state);
  switch (key) {
    case 'mafia':
      return alive.filter((p) => !isMafiaRole(p.role));
    case 'harlot':
    case 'bodyguard':
    case 'lawyer':
    case 'sheriff':
    case 'consigliere':
    case 'vigilante':
    case 'hunter':
    case 'maniac':
      return alive.filter((p) => p.id !== actor.id);
    case 'blackmailer':
      return alive.filter((p) => p.id !== actor.id && !isMafiaRole(p.role));
    case 'donCheck':
      return alive.filter((p) => p.id !== actor.id);
    case 'doctor':
      return alive.filter(
        (p) =>
          !(
            state.lastDoctorNight === state.night - 1 &&
            state.lastDoctorTarget === p.id
          ),
      );
    default:
      return [];
  }
}

export function targetsForCurrentStep(state: GameState): Player[] {
  if (!state.nightStep) return [];
  return targetsForStep(state, state.nightStep);
}

export function setPick(state: GameState, targetId: string): boolean {
  if (state.phase !== 'night' || !state.nightStep) return false;
  const key = state.nightStep;
  const actor = actorForStep(state, key);
  if (!actor) return false;
  const target = targetsForStep(state, key).find((p) => p.id === targetId);
  if (!target) return false;
  state.picks[key] = targetId;
  const meta = STEP_META[key];
  const verb =
    key === 'mafia'
      ? 'Мафия выбрала цель'
      : key === 'harlot'
        ? 'Путана выбрала цель'
        : key === 'doctor'
          ? 'Доктор выбрал цель'
          : key === 'maniac'
            ? 'Маньяк выбрал цель'
            : key === 'bodyguard'
              ? 'Телохранитель охраняет'
              : key === 'lawyer'
                ? 'Адвокат защищает'
                : key === 'sheriff'
                  ? 'Комиссар проверяет'
                  : key === 'consigliere'
                    ? 'Консильере изучает'
                    : key === 'blackmailer'
                      ? 'Шантажист выбрал жертву'
                      : key === 'vigilante'
                        ? 'Мститель целится'
                        : key === 'hunter'
                          ? 'Охотник метит'
                          : 'Дон проверяет';
  addLog(state, `${verb}: ${target.name}.`, true, 'night');

  if (key === 'sheriff' || key === 'donCheck' || key === 'consigliere') {
    const checkKind: CheckRecord['kind'] =
      key === 'donCheck' ? 'don' : key === 'consigliere' ? 'consigliere' : 'sheriff';
    state.checks = state.checks.filter(
      (c) => !(c.night === state.night && c.actorId === actor.id && c.kind === checkKind),
    );
    const blocked = state.picks.harlot === actor.id;
    let result: CheckRecord['result'];
    let role: CheckRecord['role'] = null;
    if (blocked) {
      result = 'blocked';
    } else if (key === 'sheriff') {
      result = isMafiaRole(target.role) ? 'mafia' : 'clean';
    } else if (key === 'consigliere') {
      result = 'exact';
      role = target.role;
    } else {
      result = target.role === 'sheriff' ? 'sheriff' : 'not-sheriff';
    }
    state.checks.push({
      night: state.night,
      actorId: actor.id,
      kind: checkKind,
      targetId,
      result,
      role,
    });
    const text =
      result === 'blocked'
        ? `${meta.short}: ход заблокирован.`
        : key === 'sheriff'
          ? `Комиссар проверил: ${target.name} — ${result === 'mafia' ? 'мафия' : 'не мафия'}.`
          : key === 'consigliere'
            ? `Консильере узнал: ${target.name} — ${roleName(role)}.`
            : `Дон проверил: ${target.name} — ${result === 'sheriff' ? 'комиссар' : 'не комиссар'}.`;
    addLog(state, text, true, 'night');
  }
  return true;
}

export function advanceNight(state: GameState): void {
  if (state.phase !== 'night') return;
  if (state.nightStep && !state.picks[state.nightStep]) {
    addLog(state, `Шаг «${STEP_META[state.nightStep].title}» пропущен.`, true, 'night');
  }
  const steps = nightSteps(state);
  const index = state.nightStep ? steps.indexOf(state.nightStep) : -1;
  for (let i = index + 1; i < steps.length; i += 1) {
    if (actorForStep(state, steps[i])) {
      state.nightStep = steps[i];
      return;
    }
  }
  state.nightStep = null;
  resolveNight(state);
}

function killPlayer(state: GameState, player: Player, cause: string): void {
  player.alive = false;
  player.deathCause = cause;
  if (cause === 'lynch' || cause === 'executed' || cause === 'exiled') {
    player.deathDay = state.day;
  } else {
    player.deathNight = state.night;
  }
}

function resolveNight(state: GameState): void {
  if (state.phase !== 'night') return;
  const blockedId = state.picks.harlot;
  const blockedPlayer = findPlayer(state, blockedId);
  const isBlocked = (p: Player | null) => !!p && blockedPlayer?.id === p.id;

  const mafiaActor = actorForStep(state, 'mafia');
  const doctorActor = actorForStep(state, 'doctor');
  const maniacActor = actorForStep(state, 'maniac');
  const bodyguardActor = actorForStep(state, 'bodyguard');
  const lawyerActor = actorForStep(state, 'lawyer');
  const vigilanteActor = actorForStep(state, 'vigilante');
  const hunterActor = actorForStep(state, 'hunter');
  const blackmailerActor = actorForStep(state, 'blackmailer');

  const savedId =
    state.picks.doctor && doctorActor && !isBlocked(doctorActor) ? state.picks.doctor : null;
  const bodyguardTarget =
    state.picks.bodyguard && bodyguardActor && !isBlocked(bodyguardActor)
      ? state.picks.bodyguard
      : null;
  const lawyerTarget =
    state.picks.lawyer && lawyerActor && !isBlocked(lawyerActor) ? state.picks.lawyer : null;
  const vigilanteTarget =
    state.picks.vigilante && vigilanteActor && !isBlocked(vigilanteActor)
      ? state.picks.vigilante
      : null;
  const hunterTarget =
    state.picks.hunter && hunterActor && !isBlocked(hunterActor) ? state.picks.hunter : null;

  if (vigilanteTarget) state.vigilanteShots -= 1;
  state.hunterMark = hunterTarget;

  const deaths = new Map<string, NightOutcome['deaths'][number]['cause']>();
  if (state.picks.mafia && mafiaActor && !isBlocked(mafiaActor)) {
    deaths.set(state.picks.mafia, 'mafia');
  }
  if (state.picks.maniac && maniacActor && !isBlocked(maniacActor)) {
    deaths.set(state.picks.maniac, 'maniac');
  }
  if (vigilanteTarget) deaths.set(vigilanteTarget, 'vigilante');
  if (savedId) deaths.delete(savedId);

  let bodyguardSavedId: string | null = null;
  if (bodyguardTarget && bodyguardActor) {
    addLog(state, `Телохранитель охранял: ${playerName(state, bodyguardTarget)}.`, true, 'night');
    if (deaths.has(bodyguardTarget) && bodyguardTarget !== savedId) {
      deaths.delete(bodyguardTarget);
      bodyguardSavedId = bodyguardTarget;
      if (bodyguardActor.alive) {
        deaths.set(bodyguardActor.id, 'bodyguard');
        addLog(
          state,
          `Телохранитель ${bodyguardActor.name} погиб, защищая ${playerName(state, bodyguardTarget)}.`,
          true,
          'night',
        );
      }
    }
  }

  if (hunterTarget && deaths.has(hunterActor?.id ?? '')) {
    deaths.set(hunterTarget, 'hunter');
    addLog(
      state,
      `Охотник ${hunterActor?.name ?? ''} погиб и утянул за собой ${playerName(state, hunterTarget)}.`,
      true,
      'night',
    );
  } else if (hunterTarget) {
    addLog(state, `Охотник помечен: ${playerName(state, hunterTarget)}.`, true, 'night');
  }
  if (vigilanteTarget) {
    addLog(
      state,
      `Мститель стрелял: ${playerName(state, vigilanteTarget)}${
        savedId === vigilanteTarget ? ' — спасён лечением.' : ''
      } Осталось патронов: ${state.vigilanteShots}.`,
      true,
      'night',
    );
  }
  if (lawyerTarget) {
    state.lawyerShield = lawyerTarget;
    state.lawyerUsed = true;
    addLog(
      state,
      `Адвокат защитил от казни: ${playerName(state, lawyerTarget)}.`,
      true,
      'night',
    );
  }
  const blackmailedId =
    state.picks.blackmailer && blackmailerActor && !isBlocked(blackmailerActor)
      ? state.picks.blackmailer
      : null;
  if (blackmailedId) {
    state.blackmailedId = blackmailedId;
    addLog(
      state,
      `Шантажист зашил рот: ${playerName(state, blackmailedId)}.`,
      true,
      'night',
    );
  }

  const outcome: NightOutcome = {
    blockedId,
    savedId,
    deaths: [...deaths.entries()].map(([id, cause]) => ({ id, cause })),
    donCheck: state.picks.donCheck
      ? {
          targetId: state.picks.donCheck,
          result:
            state.checks.find(
              (c) =>
                c.night === state.night &&
                c.kind === 'don' &&
                c.targetId === state.picks.donCheck,
            )?.result ?? 'not-sheriff',
        }
      : null,
    sheriffCheck: state.picks.sheriff
      ? {
          targetId: state.picks.sheriff,
          result:
            state.checks.find(
              (c) =>
                c.night === state.night &&
                c.kind === 'sheriff' &&
                c.targetId === state.picks.sheriff,
            )?.result ?? 'clean',
        }
      : null,
    consigliereCheck: state.picks.consigliere
      ? {
          targetId: state.picks.consigliere,
          role:
            state.checks.find(
              (c) =>
                c.night === state.night &&
                c.kind === 'consigliere' &&
                c.targetId === state.picks.consigliere,
            )?.role ?? null,
        }
      : null,
    bodyguardTarget,
    bodyguardSavedId,
    lawyerTarget,
    blackmailedId,
    hunterTarget,
  };
  state.outcome = outcome;

  if (blockedPlayer) {
    addLog(state, `Путана заблокировала игрока: ${blockedPlayer.name}.`, true, 'night');
  }
  if (state.picks.doctor && doctorActor && !isBlocked(doctorActor)) {
    state.lastDoctorTarget = state.picks.doctor;
    state.lastDoctorNight = state.night;
    addLog(state, `Доктор лечил: ${playerName(state, state.picks.doctor)}.`, true, 'night');
  }
  if (state.picks.mafia && mafiaActor) {
    addLog(
      state,
      isBlocked(mafiaActor)
        ? 'Дон был заблокирован — выстрела мафии не было.'
        : `Мафия стреляла: ${playerName(state, state.picks.mafia)}${
            savedId === state.picks.mafia ? ' — спасён доктором.' : '.'
          }`,
      true,
      'night',
    );
  }
  if (state.picks.maniac && maniacActor) {
    addLog(
      state,
      isBlocked(maniacActor)
        ? 'Маньяк был заблокирован.'
        : `Маньяк убил: ${playerName(state, state.picks.maniac)}${
            savedId === state.picks.maniac ? ' — спасён доктором.' : '.'
          }`,
      true,
      'night',
    );
  }

  const dead: Player[] = [];
  for (const [id, cause] of deaths.entries()) {
    const player = findPlayer(state, id);
    if (player?.alive) {
      killPlayer(state, player, cause);
      dead.push(player);
    }
  }
  state.lastNightDeaths = dead.map((p) => p.id);

  if (dead.length > 0) {
    addLog(
      state,
      `Утро ${state.night}. Погиб${dead.length > 1 ? 'ли' : ''}: ${dead
        .map((p) => `${p.name} (${roleName(p.role)})`)
        .join(', ')}.`,
      false,
      'death',
    );
  } else {
    addLog(state, `Утро ${state.night}. Город проснулся без потерь.`, false, 'death');
  }

  state.phase = 'morning';
  const winner = evaluateWinner(state);
  if (winner) finishGame(state, winner);
}

export function startDay(state: GameState): void {
  if (state.phase === 'ended') return;
  state.day += 1;
  state.phase = 'day';
  state.timer = null;
  if (state.settings.discussionSeconds > 0) {
    setTimer(state, 'day', state.settings.discussionSeconds);
  }
  addLog(state, `День ${state.day}. Город обсуждает.`, false, 'day');
}

export function startVote(state: GameState): void {
  if (state.phase === 'ended') return;
  state.phase = 'vote';
  state.votes = {};
  state.voteClosed = false;
  state.voteResult = null;
  state.verdictApplied = false;
  state.timer = null;
  if (state.settings.voteSeconds > 0) {
    setTimer(state, 'vote', state.settings.voteSeconds);
  }
  addLog(state, 'Голосование. У каждого живого один голос.', false, 'vote');
  if (state.blackmailedId) {
    addLog(state, `Шантажист лишил голоса: ${playerName(state, state.blackmailedId)}.`, false, 'vote');
  }
}

export function castVote(state: GameState, voterId: string, target: VoteTarget): boolean {
  if (state.phase !== 'vote' || state.voteClosed) return false;
  const voter = findPlayer(state, voterId);
  if (!voter?.alive) return false;
  if (state.blackmailedId === voterId) return false;
  if (target !== 'skip') {
    const targetPlayer = findPlayer(state, target);
    if (!targetPlayer?.alive || targetPlayer.id === voter.id) return false;
  }
  state.votes[voterId] = target;
  return true;
}

export function allVotesIn(state: GameState): boolean {
  const alive = alivePlayers(state).filter((p) => p.id !== state.blackmailedId);
  return alive.length > 0 && alive.every((p) => state.votes[p.id] !== undefined);
}

export function voteCounts(state: GameState): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const p of alivePlayers(state)) counts[p.id] = 0;
  for (const [voterId, target] of Object.entries(state.votes)) {
    const voter = findPlayer(state, voterId);
    if (!voter?.alive) continue;
    const weight = voter.role === 'mayor' ? 2 : 1;
    if (target !== 'skip' && counts[target] !== undefined) counts[target] += weight;
  }
  return counts;
}

export function closeVote(state: GameState): void {
  if (state.phase !== 'vote' || state.voteClosed) return;
  const counts = voteCounts(state);
  let abstained = 0;
  for (const target of Object.values(state.votes)) {
    if (target === 'skip') abstained += 1;
  }
  let max = 0;
  for (const n of Object.values(counts)) max = Math.max(max, n);
  const leaders = Object.entries(counts)
    .filter(([, n]) => n === max && max > 0)
    .map(([id]) => id);
  let tie = leaders.length > 1;
  let lynchedId = leaders.length === 1 ? leaders[0] : null;
  let savedByLawyer: string | null = null;
  if (lynchedId && state.lawyerShield === lynchedId) {
    savedByLawyer = lynchedId;
    lynchedId = null;
    tie = false;
  }
  state.lawyerShield = null;
  const result: VoteResult = {
    counts,
    lynchedId,
    tie,
    abstained,
    voters: { ...state.votes },
    savedByLawyer,
  };
  state.voteResult = result;
  state.voteClosed = true;
  state.phase = 'verdict';
  state.timer = null;
  addLog(
    state,
    savedByLawyer
      ? `Вмешательство адвоката: казнь ${playerName(state, savedByLawyer)} отменена.`
      : tie
        ? 'Голоса разделились. Никто не набрал большинства.'
        : lynchedId
          ? `Город вынес приговор: ${playerName(state, lynchedId)}.`
          : 'Ни один голос не был отдан.',
    false,
    'vote',
  );
  addLog(
    state,
    `Голоса: ${alivePlayers(state)
      .map((p) => {
        const v = state.votes[p.id];
        return `${p.name} → ${
          v === 'skip' || v === undefined ? 'воздержался' : playerName(state, v)
        }`;
      })
      .join('; ')}.`,
    true,
    'vote',
  );
}

export function applyVerdict(state: GameState, pardon = false): void {
  if (state.phase !== 'verdict' || state.verdictApplied) return;
  const target = findPlayer(state, state.voteResult?.lynchedId ?? null);
  if (target && !pardon) {
    killPlayer(state, target, 'lynch');
    state.lastLynch = target.id;
    addLog(
      state,
      `Город казнил ${target.name}. Он был — ${roleName(target.role)}.`,
      false,
      'death',
    );
    if (target.role === 'jester') {
      state.verdictApplied = true;
      finishGame(state, 'jester');
      return;
    }
  } else if (target && pardon) {
    addLog(state, `Ведущий помиловал ${target.name}. Никого не казнили.`, false, 'vote');
  } else {
    addLog(state, 'Никого не казнили. Город расходится по домам.', false, 'vote');
  }
  state.verdictApplied = true;
  const winner = evaluateWinner(state);
  if (winner) finishGame(state, winner);
}

export function beginNextNight(state: GameState): void {
  if (state.phase !== 'verdict' || !state.verdictApplied) return;
  startNight(state);
}

export function evaluateWinner(state: GameState): Team | null {
  const alive = alivePlayers(state);
  const mafia = alive.filter((p) => isMafiaRole(p.role)).length;
  const maniac = alive.filter((p) => p.role === 'maniac').length;
  const jester = alive.filter((p) => p.role === 'jester').length;
  if (alive.length === 0) return 'city';
  if (jester === 1 && alive.length === 1) return 'jester';
  if (maniac === 1 && alive.length === 2) return 'maniac';
  if (mafia === 0 && maniac === 0) return 'city';
  if (mafia > 0 && mafia >= alive.length - mafia) return 'mafia';
  if (maniac === 1 && alive.length === 1) return 'maniac';
  return null;
}

export function finishGame(state: GameState, team: Team): void {
  state.phase = 'ended';
  state.winner = team;
  state.timer = null;
  addLog(
    state,
    `Партия окончена. Победа ${team === 'city' ? 'города' : team === 'mafia' ? 'мафии' : team === 'maniac' ? 'маньяка' : 'шута'}.`,
    false,
    'win',
  );
}

export function resetForLobby(state: GameState): void {
  state.phase = 'lobby';
  state.night = 0;
  state.day = 0;
  state.nightStep = null;
  state.picks = emptyPicks();
  state.outcome = null;
  state.checks = [];
  state.votes = {};
  state.voteClosed = false;
  state.voteResult = null;
  state.verdictApplied = false;
  state.lastNightDeaths = [];
  state.lastLynch = null;
  state.winner = null;
  state.dealOrder = [];
  state.dealIndex = 0;
  state.timer = null;
  state.lastDoctorTarget = null;
  state.lastDoctorNight = 0;
  state.lawyerUsed = false;
  state.lawyerShield = null;
  state.startedAt = null;
  state.log = [];
  for (const p of state.players) {
    p.role = null;
    p.alive = true;
    p.deathCause = null;
    p.deathNight = null;
    p.deathDay = null;
  }
  addLog(state, 'Новая партия. Стол собран заново.', false, 'system');
}

export function adminSetAlive(state: GameState, playerId: string, alive: boolean): boolean {
  if (state.phase === 'ended') return false;
  const player = findPlayer(state, playerId);
  if (!player) return false;
  if (player.alive === alive) return false;
  player.alive = alive;
  if (alive) {
    player.deathCause = null;
    player.deathNight = null;
    player.deathDay = null;
    addLog(state, `Ведущий вернул ${player.name} в игру.`, false, 'system');
  } else {
    player.deathCause = 'admin';
    player.deathNight = state.phase === 'night' ? state.night : null;
    player.deathDay = state.phase === 'day' ? state.day : null;
    addLog(state, `Ведущий вывел ${player.name} из игры.`, false, 'system');
  }
  const winner = evaluateWinner(state);
  if (winner) finishGame(state, winner);
  return true;
}

export function advanceDeal(state: GameState): void {
  if (state.phase !== 'deal') return;
  state.dealIndex = Math.min(state.players.length, state.dealIndex + 1);
}

export function dealPlayer(state: GameState): Player | null {
  const id = state.dealOrder[state.dealIndex];
  return findPlayer(state, id ?? null);
}

export function dealComplete(state: GameState): boolean {
  return state.dealIndex >= state.players.length;
}

export function setTimer(state: GameState, kind: 'day' | 'vote', seconds: number): void {
  if (seconds <= 0) {
    state.timer = null;
    return;
  }
  state.timer = {
    kind,
    endsAt: Date.now() + seconds * 1000,
    remaining: seconds * 1000,
    running: true,
    duration: seconds * 1000,
  };
}

export function pauseTimer(state: GameState): void {
  const timer = state.timer;
  if (!timer || !timer.running) return;
  timer.remaining = Math.max(0, timer.endsAt - Date.now());
  timer.running = false;
}

export function resumeTimer(state: GameState): void {
  const timer = state.timer;
  if (!timer || timer.running || timer.remaining <= 0) return;
  timer.endsAt = Date.now() + timer.remaining;
  timer.running = true;
}

export function resetTimer(state: GameState): void {
  const timer = state.timer;
  if (!timer) return;
  timer.remaining = timer.duration;
  timer.endsAt = Date.now() + timer.duration;
  timer.running = true;
}

export function timerLeft(timer: TimerState | null): number {
  if (!timer) return 0;
  return timer.running ? Math.max(0, timer.endsAt - Date.now()) : Math.max(0, timer.remaining);
}

export function publicLog(state: GameState): typeof state.log {
  return state.log.filter((entry) => !entry.secret).slice(-60);
}

export function voteLabel(state: GameState, target: VoteTarget | null): string {
  if (!target) return 'не голосовал';
  if (target === 'skip') return 'воздержался';
  return playerName(state, target);
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function fullLogText(state: GameState): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const lines: string[] = [];
  lines.push('МАФИЯ 1947 — ПРОТОКОЛ ПАРТИИ');
  lines.push('================================');
  lines.push(`Дело: ${state.code ?? 'локальная партия'}`);
  lines.push(`Ведущий: ${state.hostName}`);
  lines.push(`Дата: ${new Date().toLocaleString('ru-RU')}`);
  lines.push('');
  lines.push('СТОЛ');
  for (const p of state.players) {
    lines.push(
      `  ${p.name} — ${roleName(p.role)} — ${p.alive ? 'жив' : 'выбыл'}${
        p.deathCause ? ` (${p.deathCause})` : ''
      }`,
    );
  }
  lines.push('');
  lines.push('ХРОНИКА');
  for (const entry of state.log) {
    const time = new Date(entry.at);
    lines.push(
      `  [${pad(time.getHours())}:${pad(time.getMinutes())}] ${
        entry.secret ? '[ТОЛЬКО ВЕДУЩИЙ] ' : ''
      }${entry.text}`,
    );
  }
  lines.push('');
  lines.push(
    state.winner
      ? `ИТОГ: победа ${teamName(state.winner).toLowerCase()}.`
      : 'ИТОГ: партия не завершена.',
  );
  return lines.join('\r\n');
}

function publicPlayers(state: GameState): PublicPlayer[] {
  const revealAll = state.phase === 'ended';
  return state.players.map((p) => ({
    id: p.id,
    name: p.name,
    alive: p.alive,
    connected: p.connected,
    kind: p.kind,
    role: !p.alive || revealAll ? p.role : null,
    deathCause: p.deathCause,
    deathNight: p.deathNight,
    deathDay: p.deathDay,
  }));
}

export function clientView(state: GameState, viewerId: string | null): ClientView {
  const viewer = findPlayer(state, viewerId);
  const isSpectator = !viewer || !viewer.role;
  const alive = alivePlayers(state);
  const counts = voteCounts(state);
  const voted = Object.keys(state.votes).filter((id) => findPlayer(state, id)?.alive);
  const voteResult = state.voteClosed ? state.voteResult : null;

  let self: SelfView | null = null;
  if (viewer && viewer.role) {
    let action: ActionView | null = null;
    if (state.phase === 'night' && state.nightStep && viewer.alive) {
      const actor = actorForStep(state, state.nightStep);
      if (actor?.id === viewer.id) {
        const meta = STEP_META[state.nightStep];
        let hint = meta.hint;
        if (state.nightStep === 'doctor' && state.lastDoctorNight === state.night - 1) {
          hint = `${hint} В прошлую ночь вы уже лечили ${playerName(
            state,
            state.lastDoctorTarget,
          )} — его выбрать снова нельзя.`;
        }
        if (state.nightStep === 'doctor' && actor.role === 'nurse') {
          hint = 'Доктор погиб — обходы перешли к вам. Выберите, кого лечить этой ночью.';
        }
        if (state.nightStep === 'sheriff' && actor.role === 'sergeant') {
          hint = 'Комиссар погиб — проверки перешли к вам. Проверьте одного игрока: мафия или нет.';
        }
        if (state.nightStep === 'vigilante') {
          hint = `Патронов осталось: ${state.vigilanteShots}. Ночью вы убиваете любого, кроме себя. Промах — смерть невинного.`;
        }
        if (state.nightStep === 'hunter') {
          hint = 'Пометьте жертву. Если этой ночью вы погибнете, помеченный умрёт вместе с вами.';
        }
        if (state.nightStep === 'blackmailer') {
          hint = 'Выберите игрока: завтра он не сможет голосовать. Мирные не узнают почему.';
        }
        if (state.nightStep === 'consigliere') {
          hint = 'Выберите игрока — вы узнаете его точную роль.';
        }
        action = {
          kind: 'night',
          key: state.nightStep,
          title: meta.title,
          hint,
          targets: targetsForStep(state, state.nightStep).map((p) => p.id),
          selected: state.picks[state.nightStep],
        };
      }
    } else if (state.phase === 'vote' && viewer.alive && !state.voteClosed) {
      if (state.blackmailedId === viewer.id) {
        action = null;
      } else {
        action = {
          kind: 'vote',
          title: 'Голосование',
          hint: 'Один голос. Можно воздержаться. Голос можно поменять до закрытия.',
          targets: alive.filter((p) => p.id !== viewer.id).map((p) => p.id),
          selected: state.votes[viewer.id] ?? null,
        };
      }
    }

    const teammates =
      isMafiaRole(viewer.role)
        ? state.players
            .filter((p) => p.id !== viewer.id && isMafiaRole(p.role))
            .map((p) => ({ id: p.id, name: p.name, alive: p.alive }))
        : [];

    self = {
      id: viewer.id,
      name: viewer.name,
      role: viewer.role,
      alive: viewer.alive,
      deathCause: viewer.deathCause,
      teammates,
      checks: state.checks.filter((c) => c.actorId === viewer.id),
      action,
      votedFor: state.votes[viewer.id] ?? null,
      blackmailed: state.phase === 'vote' && state.blackmailedId === viewer.id,
    };
  }

  const deaths = state.lastNightDeaths
    .map((id) => findPlayer(state, id))
    .filter((p): p is Player => !!p)
    .map((p) => ({ id: p.id, name: p.name, role: p.role, cause: p.deathCause }));

  return {
    serverTime: Date.now(),
    code: state.code,
    hostName: state.hostName,
    mode: state.mode,
    phase: state.phase,
    night: state.night,
    day: state.day,
    winner: state.winner,
    players: publicPlayers(state),
    step: null,
    lastNightDeaths: deaths,
    lastLynch: state.lastLynch
      ? {
          id: state.lastLynch,
          name: playerName(state, state.lastLynch),
          role: findPlayer(state, state.lastLynch)?.role ?? null,
        }
      : null,
    vote: {
      closed: state.voteClosed,
      counts,
      voted,
      total: alive.length,
      result: voteResult,
    },
    verdictApplied: state.verdictApplied,
    timer: state.timer,
    log: publicLog(state),
    self,
    spectator: isSpectator,
    settings: { autoAdvance: state.settings.autoAdvance },
  };
}

export function roleIcon(role: RoleId): string {
  return ROLES[role].icon;
}
