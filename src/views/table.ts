import type { App } from '../app';
import type {
  ClientView,
  GameState,
  Player,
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

function splitSeats<T>(items: T[]): { top: T[]; left: T[]; right: T[]; bottom: T[] } {
  const n = items.length;
  if (n <= 4) {
    const top = Math.ceil(n / 2);
    return { top: items.slice(0, top), left: [], right: [], bottom: items.slice(top) };
  }
  if (n === 5) {
    return {
      top: items.slice(0, 2),
      left: items.slice(2, 3),
      right: items.slice(3, 4),
      bottom: items.slice(4),
    };
  }
  if (n === 6) {
    return {
      top: items.slice(0, 2),
      left: items.slice(2, 3),
      right: items.slice(3, 4),
      bottom: items.slice(4),
    };
  }
  if (n === 7) {
    return {
      top: items.slice(0, 3),
      left: items.slice(3, 4),
      right: items.slice(4, 5),
      bottom: items.slice(5),
    };
  }
  if (n <= 10) {
    const top = 3;
    const bottom = 3;
    const side = n - top - bottom;
    const left = Math.ceil(side / 2);
    return {
      top: items.slice(0, top),
      left: items.slice(top, top + left),
      right: items.slice(top + left, top + side),
      bottom: items.slice(top + side),
    };
  }
  const top = 4;
  const bottom = 4;
  const side = n - top - bottom;
  const left = Math.ceil(side / 2);
  return {
    top: items.slice(0, top),
    left: items.slice(top, top + left),
    right: items.slice(top + left, top + side),
    bottom: items.slice(top + side),
  };
}

function seatCard(
  player: SeatPlayer,
  index: number,
  ctx: SeatContext,
): HTMLElement {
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
      'aria-label': `${player.name}, ${displayRole}${
        player.alive ? '' : ', выбыл'
      }`,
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
      isSpeaking
        ? h('span', { class: 'seat-mic-live' }, icon('mic', 11))
        : null,
      isActor ? h('span', { class: 'seat-turn' }, 'ход') : null,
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
      h(
        'span',
        { class: `seat-vote${voteCount > 0 ? ' is-counted' : ''}`, text: String(voteCount) },
      ),
    ),
    !player.alive ? h('span', { class: 'seat-stamp', text: deadCause ?? 'ВЫБЫЛ' }) : null,
    isTarget && !isSelected ? h('span', { class: 'seat-target-hint', text: 'цель' }) : null,
  );
}

const ICON_CROWN = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18h20M4 18l2-9 4 3 2-6 2 6 4-3 2 9"/></svg>`;

function seatGroup(
  players: SeatPlayer[],
  startIndex: number,
  ctx: SeatContext,
): HTMLElement[] {
  return players.map((player, offset) => seatCard(player, startIndex + offset, ctx));
}

function seatLayout(players: SeatPlayer[], ctx: SeatContext): HTMLElement[] {
  const split = splitSeats(players);
  const top = seatGroup(split.top, 0, ctx);
  const left = seatGroup(split.left, split.top.length, ctx);
  const right = seatGroup(split.right, split.top.length + split.left.length, ctx);
  const bottom = seatGroup(
    split.bottom,
    split.top.length + split.left.length + split.right.length,
    ctx,
  );
  const all = players.map((player, index) => seatCard(player, index, ctx));

  return [
    h('div', { class: 'table-row table-row--top' }, ...top),
    h(
      'div',
      { class: 'table-middle' },
      h('div', { class: 'table-col table-col--left' }, ...left),
      h('div', { class: 'table-center-slot' }),
      h('div', { class: 'table-col table-col--right' }, ...right),
    ),
    h('div', { class: 'table-row table-row--bottom' }, ...bottom),
    h('div', { class: 'table-mobile-seats' }, ...all),
  ];
}

function tableTopbar(
  app: App,
  opts: {
    code: string | null;
    phase: string;
    online: boolean;
    host: boolean;
  },
): HTMLElement {  return h(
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

function corner(className: string): HTMLElement {
  return h('span', { class: `frame-corner ${className}`, 'aria-hidden': 'true' });
}

function tableFrame(
  clock: HTMLElement,
  content: HTMLElement,
  feed: HTMLElement,
  extraClass = '',
): HTMLElement {
  return h(
    'div',
    { class: `table-frame ${extraClass}`.trim() },
    corner('frame-corner--tl'),
    corner('frame-corner--tr'),
    corner('frame-corner--bl'),
    corner('frame-corner--br'),
    clock,
    h('div', { class: 'table-center-body' }, content),
    feed,
  );
}

function clockLabel(state?: GameState, view?: ClientView): string {
  if (view) {
    if (view.phase === 'night') return `Ночь ${view.night}`;
    if (view.phase === 'morning') return `Утро ${view.night}`;
    if (view.phase === 'day') return `День ${view.day}`;
    if (view.phase === 'vote') return 'Голосование';
    if (view.phase === 'verdict') return 'Приговор';
    if (view.phase === 'ended') return 'Итог';
    return 'Стол';
  }
  if (state) {
    if (state.phase === 'night') return `Ночь ${state.night}`;
    if (state.phase === 'morning') return `Утро ${state.night}`;
    if (state.phase === 'day') return `День ${state.day}`;
    if (state.phase === 'vote') return 'Голосование';
    if (state.phase === 'verdict') return 'Приговор';
    if (state.phase === 'ended') return 'Итог';
    if (state.phase === 'deal') return 'Раздача';
    return 'Стол';
  }
  return 'Стол';
}

function phaseIcon(state?: GameState, view?: ClientView): string {
  const phase = view?.phase ?? state?.phase;
  if (phase === 'night') return 'moon';
  if (phase === 'morning') return 'sun';
  if (phase === 'day') return 'sun';
  if (phase === 'vote') return 'gavel';
  if (phase === 'verdict') return 'gavel';
  if (phase === 'ended') return 'skull';
  return 'moon';
}

function clockHint(state?: GameState, view?: ClientView): string {
  const phase = view?.phase ?? state?.phase;
  if (phase === 'night') return 'город спит';
  if (phase === 'morning') return 'город просыпается';
  if (phase === 'day') return 'обсуждение';
  if (phase === 'vote') return 'голосование';
  if (phase === 'verdict') return 'приговор';
  if (phase === 'ended') return 'дело закрыто';
  if (phase === 'deal') return 'раздача ролей';
  return 'дело открыто';
}

function tableClock(state?: GameState, view?: ClientView): HTMLElement {
  const timer = view?.timer ?? state?.timer ?? null;
  const label = clockLabel(state, view);
  if (timer) {
    const remaining = timer.running
      ? Math.max(0, timer.endsAt - Date.now())
      : Math.max(0, timer.remaining);
    const fraction = timer.duration > 0 ? Math.max(0, Math.min(1, remaining / timer.duration)) : 0;
    const dial = h(
      'div',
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
      h('span', { class: 'clock-caption', text: timer.kind === 'vote' ? 'до приговора' : 'до дня' }),
    );
    dial.dataset.timerDial = '';
    dial.dataset.ends = String(timer.endsAt);
    dial.dataset.remaining = String(timer.remaining);
    dial.dataset.running = timer.running ? '1' : '0';
    dial.dataset.duration = String(timer.duration);
    return h(
      'div',
      { class: 'table-clock' },
      dial,
      h('span', { class: 'table-clock-label', text: label }),
    );
  }
  return h(
    'div',
    { class: 'table-clock table-clock--static' },
    h(
      'div',
      { class: 'clock-static' },
      icon(phaseIcon(state, view), 24),
      h('b', { text: label.split(' ')[0] }),
      h('span', { text: label.split(' ').slice(1).join(' ') || '1947' }),
    ),
    h('span', { class: 'table-clock-label', text: clockHint(state, view) }),
  );
}

function tableFeed(entries: { at: number; text: string; secret: boolean }[], mode: SeatMode): HTMLElement {
  const shown = entries.filter((entry) => mode === 'host' || !entry.secret).slice(-4);
  return h(
    'div',
    { class: 'table-feed' },
    h(
      'div',
      { class: 'table-feed-head' },
      icon('file-text', 13),
      h('span', { text: mode === 'host' ? 'Хроника дела' : 'Город говорит' }),
      h('i', { text: String(entries.length) }),
    ),
    shown.length > 0
      ? h(
          'div',
          { class: 'table-feed-list' },
          ...shown.map((entry) =>
            h(
              'p',
              { class: entry.secret ? 'is-secret' : '' },
              h('span', { text: fmtTime(entry.at) }),
              h('b', { text: entry.text }),
            ),
          ),
        )
      : h('p', { class: 'table-feed-empty', text: 'Пока тихо. Город ждёт.' }),
  );
}

function logEntries(state?: GameState, view?: ClientView): { at: number; text: string; secret: boolean }[] {
  if (state) return state.log;
  return view?.log ?? [];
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
  const selected = state.nightStep ? state.picks[state.nightStep] : null;
  const counts = state.phase === 'vote' ? voteCounts(state) : {};
  const ctx: SeatContext = {
    mode: 'host',
    app,
    state,
    seats: state.players.map((p) => p.id),
    targets,
    selected,
    actorId: currentActor(state)?.id ?? null,
    votes: counts,
    voted: new Set(Object.keys(state.votes)),
    speaking: app.speakingIds,
  };

  const layout = seatLayout(state.players, ctx);
  const centerSlot = layout[1].querySelector('.table-center-slot');
  const content = phasePanel(app, state);
  centerSlot?.append(
    tableFrame(
      tableClock(state),
      content,
      tableFeed(logEntries(state), 'host'),
      'table-frame--host',
    ),
  );

  return h(
    'div',
    { class: 'table-screen table-screen--host' },
    tableTopbar(app, {
      code: state.mode === 'online' ? state.code : null,
      phase: clockLabel(state),
      online: state.mode === 'online',
      host: true,
    }),
    connectionBanner(app),
    h('div', { class: 'table-stage' }, ...layout),
    tableLog(app, logEntries(state), 'host'),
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

  const layout = seatLayout(view.players, ctx);
  const centerSlot = layout[1].querySelector('.table-center-slot');
  const center = isSpectator ? SpectatorView({ view }) : GamePlayerView({ view, app });
  centerSlot?.append(
    tableFrame(
      tableClock(undefined, view),
      center,
      tableFeed(logEntries(undefined, view), 'player'),
      `table-frame--player${isSpectator ? ' table-frame--spectator' : ''}`,
    ),
  );

  return h(
    'div',
    { class: `table-screen table-screen--player${isSpectator ? ' is-spectator' : ''}` },
    tableTopbar(app, {
      code: view.code,
      phase: clockLabel(undefined, view),
      online: view.mode === 'online' && !!self,
      host: false,
    }),
    connectionBanner(app),
    h('div', { class: 'table-stage' }, ...layout),
    tableLog(app, logEntries(undefined, view), 'player'),
    ...playerOverlays(app),
  );
}
