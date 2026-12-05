import type { App } from '../app';
import type {
  ClientView,
  GameState,
  Player,
  TimerState,
} from '../game/types';
import {
  currentActor,
  targetsForCurrentStep,
  voteCounts,
} from '../game/engine';
import { ROLES, roleName } from '../game/roles';
import {
  causeLabel,
  fmtClock,
  fmtTime,
  h,
  icon,
  roleChip,
} from '../ui/dom';
import { seatFace } from '../ui/roleArt';
import { brand, rulesButton, soundButton } from './common';
import { phasePanel, playerModal } from './console';
import { GamePlayerView, SpectatorView, playerOverlays } from './player';

type SeatPlayer = Pick<
  Player,
  'id' | 'name' | 'alive' | 'connected' | 'kind' | 'role' | 'deathCause'
>;

type SeatMode = 'host' | 'player';

type SeatContext = {
  mode: SeatMode;
  app: App;
  state?: GameState;
  view?: ClientView;
  seats: string[];
  targets: Set<string>;
  selected: string | null;
  actorId: string | null;
  votes: Record<string, number>;
  voted: Set<string>;
  speaking: Set<string>;
  selfId?: string;
};

const ICON_CROWN = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18h20M4 18l2-9 4 3 2-6 2 6 4-3 2 9"/></svg>`;

function seatCard(player: SeatPlayer, index: number, ctx: SeatContext): HTMLElement {
  const isTarget = ctx.targets.has(player.id);
  const isSelected = ctx.selected === player.id;
  const isActor = ctx.actorId === player.id;
  const voteCount = ctx.votes[player.id] ?? 0;
  const isSpeaking = ctx.speaking.has(player.id);
  const isSelf = ctx.selfId === player.id;
  const role = player.role;
  const team = role ? ROLES[role].team : null;
  const canShowRole =
    ctx.mode === 'host'
      ? !!role && !ctx.app.rolesHidden
      : !!role;
  const displayRole = canShowRole ? roleName(role) : 'роль скрыта';
  const deadCause = !player.alive ? causeLabel(player.deathCause) : null;

  const onClick = () => {
    if (ctx.mode === 'host') {
      if (isTarget) ctx.app.selectTarget(player.id);
      else ctx.app.openPlayer(player.id);
      return;
    }
    const action = ctx.view?.self?.action;
    if (!action || !isTarget) return;
    if (action.kind === 'night') ctx.app.playerTarget(player.id);
    else ctx.app.playerVote(player.id);
  };

  return h(
    'button',
    {
      class: [
        'seat-card',
        canShowRole && team ? `seat-card--${team}` : '',
        player.alive ? '' : 'is-dead',
        isTarget ? 'is-target' : '',
        isSelected ? 'is-selected' : '',
        isActor ? 'is-actor' : '',
        isSpeaking ? 'is-speaking' : '',
        isSelf ? 'is-self' : '',
        ctx.voted.has(player.id) ? 'is-voted' : '',
      ]
        .filter(Boolean)
        .join(' '),
      type: 'button',
      title:
        ctx.mode === 'host'
          ? `${player.name} · ${displayRole}${isTarget ? ' · выбрать целью' : ' · открыть досье'}`
          : player.name,
      'aria-label': `${player.name}, ${displayRole}${player.alive ? '' : ', выбыл'}`,
      onclick: onClick,
    },
    h('span', { class: 'seat-index', text: String(index + 1).padStart(2, '0') }),
    h('span', {
      class: 'seat-crown',
      html: canShowRole && role && (role === 'don' || role === 'mayor') ? ICON_CROWN : '',
    }),
    h(
      'span',
      { class: 'seat-photo' },
      h('span', { class: 'seat-photo-art', html: seatFace(ctx.seats, index) }),
      isSpeaking ? h('span', { class: 'seat-mic-live' }, icon('mic', 11)) : null,
      isActor ? h('span', { class: 'seat-turn' }, 'ходит') : null,
    ),
    h(
      'span',
      { class: 'seat-info' },
      h('b', { class: 'seat-name', text: player.name }),
      canShowRole && role
        ? h('span', { class: 'seat-role' }, roleChip(role, false))
        : ctx.mode === 'host' && ctx.app.rolesHidden
          ? h('span', { class: 'seat-role seat-role--hidden' }, icon('lock', 10))
          : null,
    ),
    h(
      'span',
      { class: 'seat-bottom' },
      h('span', {
        class: `seat-status ${player.kind === 'online' && !player.connected ? 'is-off' : ''}`,
        text: player.alive
          ? player.kind === 'online'
            ? player.connected
              ? 'на связи'
              : 'offline'
            : player.kind === 'bot'
              ? 'бот'
              : player.kind === 'guest'
                ? 'гость'
                : 'за столом'
          : deadCause ?? 'выбыл',
      }),
      h('span', { class: `seat-vote${voteCount > 0 ? ' is-counted' : ''}`, text: String(voteCount) }),
    ),
    !player.alive ? h('span', { class: 'seat-stamp', text: 'выбыл' }) : null,
  );
}

/** Место за круглым столом: процентные координаты по эллипсу. */
function seatPos(index: number, total: number): { x: number; y: number; scale: number } {
  const step = 360 / Math.max(total, 1);
  const angle = (-90 + index * step) * (Math.PI / 180);
  const x = 50 + 45.5 * Math.cos(angle);
  const y = 50 + 41 * Math.sin(angle);
  const scale = 0.84 + 0.16 * ((Math.sin(angle) + 1) / 2);
  return { x, y, scale };
}

function tableArena(players: SeatPlayer[], ctx: SeatContext, felt: HTMLElement): HTMLElement {
  const n = players.length;
  const around = players.map((player, index) => {
    const card = seatCard(player, index, ctx);
    const pos = seatPos(index, n);
    card.style.left = `${pos.x}%`;
    card.style.top = `${pos.y}%`;
    card.style.setProperty('--seat-scale', String(pos.scale));
    card.style.zIndex = String(10 + Math.round(pos.y));
    return card;
  });
  return h(
    'div',
    { class: 'table-arena' },
    h('div', { class: 'round-table' }, h('div', { class: 'table-felt' }, felt)),
    ...around,
    h('div', { class: 'table-grid' }, ...players.map((p, i) => seatCard(p, i, ctx))),
  );
}

function phaseIconName(phase: string): string {
  if (phase === 'night') return 'moon';
  if (phase === 'morning') return 'sun';
  if (phase === 'day') return 'sun';
  if (phase === 'vote') return 'gavel';
  if (phase === 'verdict') return 'gavel';
  if (phase === 'ended') return 'skull';
  return 'moon';
}

function phaseName(view: ClientView | GameState): string {
  const phase = view.phase;
  if (phase === 'night') return `Ночь ${(view as ClientView).night ?? (view as GameState).night}`;
  if (phase === 'morning') return `Утро ${(view as ClientView).night ?? (view as GameState).night}`;
  if (phase === 'day') return `День ${(view as ClientView).day ?? (view as GameState).day}`;
  if (phase === 'vote') return 'Голосование';
  if (phase === 'verdict') return 'Приговор';
  if (phase === 'ended') return 'Итог';
  if (phase === 'deal') return 'Раздача';
  return 'Стол';
}

function timerDial(timer: TimerState | null): HTMLElement {
  if (!timer) return h('span');
  const remaining = timer.running
    ? Math.max(0, timer.endsAt - Date.now())
    : Math.max(0, timer.remaining);
  const fraction = timer.duration > 0 ? Math.max(0, Math.min(1, remaining / timer.duration)) : 0;
  return h(
    'span',
    { class: 'clock-dial', style: `--p:${fraction}` },
    h('span', {
      class: 'clock-time',
      text: fmtClock(remaining),
      dataset: {
        timer: '',
        ends: String(timer.endsAt),
        remaining: String(timer.remaining),
        running: timer.running ? '1' : '0',
      },
    }),
    h('span', { class: 'clock-caption', text: timer.kind === 'vote' ? 'до приговора' : 'обсуждение' }),
  );
}

function feltHost(state: GameState): HTMLElement {
  const step = state.nightStep;
  const actor = currentActor(state);
  const hint = step
    ? 'Нажмите на игрока за столом, чтобы выбрать его целью'
    : state.phase === 'day'
      ? 'Город обсуждает. Когда готовы — откройте голосование.'
      : 'Следуйте кнопкам под столом';
  return h(
    'div',
    { class: 'felt-body' },
    h('span', { class: 'felt-icon' }, icon(phaseIconName(state.phase), 30)),
    h('b', { class: 'felt-title', text: phaseName(state) }),
    step ? h('span', { class: 'felt-step', text: STEP_TITLES[step] }) : null,
    actor
      ? h(
          'span',
          { class: 'felt-actor' },
          h('i', { class: 'live-dot' }),
          `ходит: ${actor.name} (${roleName(actor.role)})`,
        )
      : null,
    timerDial(state.timer),
    h('p', { class: 'felt-hint', text: hint }),
  );
}

const STEP_TITLES: Record<string, string> = {
  harlot: 'Визит путаны',
  bodyguard: 'Ночная охрана',
  mafia: 'Выстрел мафии',
  donCheck: 'Проверка дона',
  consigliere: 'Совет консильере',
  blackmailer: 'Компромат',
  doctor: 'Ночной обход',
  lawyer: 'Защита адвоката',
  sheriff: 'Проверка комиссара',
  vigilante: 'Пистолет мстителя',
  hunter: 'Метка охотника',
  maniac: 'Нож маньяка',
};

function feltPlayer(view: ClientView): HTMLElement {
  const self = view.self;
  const action = self?.action ?? null;
  const hint = action
    ? action.kind === 'vote'
      ? 'Голосуйте: нажмите на игрока за столом'
      : 'Ваш ход: нажмите на игрока за столом'
    : self?.alive
      ? 'Ждите хода ведущего'
      : 'Вы выбыли — следите за партией';
  return h(
    'div',
    { class: 'felt-body' },
    h('span', { class: 'felt-icon' }, icon(phaseIconName(view.phase), 30)),
    h('b', { class: 'felt-title', text: phaseName(view) }),
    action ? h('span', { class: 'felt-step', text: action.title }) : null,
    self && self.role
      ? h('span', { class: 'felt-actor' }, `${self.name} · ${roleName(self.role)}`)
      : null,
    timerDial(view.timer),
    h('p', { class: 'felt-hint', text: hint }),
  );
}

function tableTopbar(
  app: App,
  opts: { code: string | null; phase: string; online: boolean; host: boolean },
): HTMLElement {
  return h(
    'header',
    { class: 'table-topbar' },
    brand(),
    h(
      'div',
      { class: 'table-topbar-meta' },
      opts.code ? h('span', { class: 'room-chip' }, icon('fingerprint', 13), opts.code) : null,
      h('span', { class: 'table-phase-chip', text: opts.phase }),
    ),
    h(
      'div',
      { class: 'table-topbar-actions' },
      opts.online ? micButton(app) : null,
      opts.host
        ? h(
            'button',
            {
              class: 'icon-btn',
              type: 'button',
              title: app.rolesHidden ? 'Показать роли' : 'Скрыть роли',
              'aria-pressed': app.rolesHidden ? 'true' : 'false',
              onclick: () => app.toggleRoles(),
            },
            icon(app.rolesHidden ? 'lock' : 'eye', 18),
          )
        : null,
      rulesButton(app),
      soundButton(app),
      h(
        'button',
        {
          class: 'icon-btn icon-btn--danger',
          type: 'button',
          title: 'Выйти',
          'aria-label': 'Выйти',
          onclick: () => app.leave(),
        },
        icon('log-out', 18),
      ),
    ),
  );
}

export function micButton(app: App): HTMLElement {
  const allowed = app.micAllowed();
  const on = app.micOn;
  const label = app.micBusy
    ? 'Включаю…'
    : on
      ? 'Вы говорите'
      : allowed
        ? 'Микрофон'
        : 'Микрофон закрыт';
  return h(
    'button',
    {
      class: `mic-button${on ? ' is-on' : ''}${allowed || on ? '' : ' is-locked'}`,
      type: 'button',
      'aria-pressed': on ? 'true' : 'false',
      'aria-label': label,
      disabled: app.micBusy,
      title: on
        ? 'Выключить микрофон'
        : allowed
          ? 'Включить микрофон'
          : 'Говорить можно в свой ход, в обсуждении и на голосовании',
      onclick: () => void app.toggleMic(),
    },
    icon(app.micBusy ? 'hourglass' : on ? 'mic' : 'mic-off', 18),
    h('span', { class: 'mic-label', text: label }),
    on ? h('i', { class: 'mic-dot' }) : null,
  );
}

export function connectionBanner(app: App): HTMLElement | null {
  if (app.status === 'online' || app.status === 'idle') return null;
  if (app.mode === 'local') return null;
  return h(
    'div',
    { class: `net-banner table-net-banner net-banner--${app.status}` },
    icon(app.status === 'reconnecting' ? 'rotate-cw' : 'wifi-off', 15),
    h('span', {
      text:
        app.status === 'reconnecting'
          ? 'Связь с комнатой потеряна. Переподключаемся…'
          : app.status === 'connecting'
            ? 'Подключаемся к комнате…'
            : app.uiError || 'Нет связи с комнатой.',
    }),
  );
}

function tableLog(
  app: App,
  entries: { at: number; text: string; secret: boolean }[],
  mode: SeatMode,
): HTMLElement {
  const visible = entries.filter((entry) => mode === 'host' || !entry.secret);
  return h(
    'details',
    { class: 'table-log' },
    h(
      'summary',
      null,
      icon('file-text', 15),
      'Протокол партии',
      h('span', { class: 'table-log-count', text: String(visible.length) }),
    ),
    h(
      'div',
      { class: 'table-log-list' },
      ...visible
        .slice(-80)
        .reverse()
        .map((entry) =>
          h(
            'div',
            { class: `table-log-entry${entry.secret ? ' is-secret' : ''}` },
            h('span', { class: 'log-time', text: fmtTime(entry.at) }),
            h('span', { class: 'log-text', text: entry.text }),
          ),
        ),
    ),
    mode === 'host'
      ? h(
          'div',
          { class: 'table-log-actions' },
          h(
            'button',
            { class: 'btn btn--small btn--outline', type: 'button', onclick: () => app.downloadLog() },
            icon('download', 15),
            'Скачать протокол',
          ),
        )
      : null,
  );
}

export function hostTableView(app: App): HTMLElement {
  const state = app.state;
  if (!state) return h('div');
  const targets =
    state.phase === 'night' && state.nightStep
      ? new Set(targetsForCurrentStep(state).map((player) => player.id))
      : new Set<string>();
  const ctx: SeatContext = {
    mode: 'host',
    app,
    state,
    seats: state.players.map((p) => p.id),
    targets,
    selected: state.nightStep ? state.picks[state.nightStep] : null,
    actorId: currentActor(state)?.id ?? null,
    votes: state.phase === 'vote' ? voteCounts(state) : {},
    voted: new Set(Object.keys(state.votes)),
    speaking: app.speakingIds,
  };

  return h(
    'div',
    { class: 'table-screen table-screen--host' },
    tableTopbar(app, {
      code: state.mode === 'online' ? state.code : null,
      phase: phaseName(state),
      online: state.mode === 'online',
      host: true,
    }),
    connectionBanner(app),
    tableArena(state.players, ctx, feltHost(state)),
    h('section', { class: 'table-action' }, phasePanel(app, state)),
    tableLog(app, state.log, 'host'),
    app.playerModalId ? playerModal(app, state) : null,
  );
}

export function playerTableView(app: App): HTMLElement {
  const view = app.view;
  if (!view) return h('div');
  const isSpectator = view.spectator || !view.self;
  const self = view.self;
  const action = self?.action;
  const targets = new Set(action?.targets ?? []);
  const selected = action?.selected ?? self?.votedFor ?? null;
  const counts = view.vote.result?.counts ?? view.vote.counts;
  const ctx: SeatContext = {
    mode: 'player',
    app,
    view,
    seats: view.players.map((p) => p.id),
    targets,
    selected,
    actorId: action?.kind === 'night' ? self?.id ?? null : null,
    votes: counts,
    voted: new Set(view.vote.voted),
    speaking: new Set(app.micOn && self ? [self.id] : []),
    selfId: self?.id,
  };

  return h(
    'div',
    { class: `table-screen table-screen--player${isSpectator ? ' is-spectator' : ''}` },
    tableTopbar(app, {
      code: view.code,
      phase: phaseName(view),
      online: view.mode === 'online' && !!self,
      host: false,
    }),
    connectionBanner(app),
    tableArena(view.players, ctx, feltPlayer(view)),
    h(
      'section',
      { class: 'table-action' },
      isSpectator ? SpectatorView({ view }) : GamePlayerView({ view, app }),
    ),
    tableLog(app, view.log, 'player'),
    ...playerOverlays(app),
  );
}
