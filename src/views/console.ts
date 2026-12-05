import type { App } from '../app';
import type { GameState, Player, RoleId } from '../game/types';
import {
  allVotesIn,
  alivePlayers,
  currentActor,
  dealComplete,
  dealPlayer,
  nightSteps,
  targetsForCurrentStep,
  teamName,
} from '../game/engine';
import { ROLES, STEP_META, isMafiaRole, roleName } from '../game/roles';
import {
  causeLabel,
  checkText,
  h,
  icon,
  kindLabel,
  pluralRu,
  portrait,
  roleChip,
  stamp,
  timerNode,
  fmtTime,
} from '../ui/dom';
import { topbar } from './common';

export function consoleView(app: App): HTMLElement {
  const state = app.state;
  if (!state) return h('div');
  return h(
    'div',
    { class: 'shell shell--console' },
    topbar(app, {
      code: state.mode === 'online' ? state.code : null,
      onLeave: () => app.leave(),
      leaveLabel: state.mode === 'online' ? 'Закрыть' : 'Выйти',
    }),
    h(
      'div',
      { class: 'console-strip' },
      h(
        'div',
        { class: 'console-phase' },
        h(
          'span',
          { class: `phase-stamp phase-stamp--${state.phase}` },
          phaseStamp(state),
        ),
        h(
          'span',
          { class: 'console-phase-sub' },
          state.phase === 'night' && state.nightStep
            ? STEP_META[state.nightStep].title
            : phaseSub(state),
        ),
      ),
      h(
        'div',
        { class: 'console-live' },
        h('i', { class: 'live-dot' }),
        h('span', { text: `${alivePlayers(state).length} живых из ${state.players.length}` }),
        state.mode === 'online'
          ? h('span', { class: `net-status net-status--${app.status}` }, netLabel(app))
          : h('span', { class: 'net-status net-status--local' }, icon('fingerprint', 13), 'локально'),
      ),
    ),
    h(
      'div',
      { class: 'console-grid', dataset: { tab: app.tab } },
      playersDock(app, state),
      h('main', { class: 'dock phase-dock' }, phasePanel(app, state)),
      logDock(app, state),
    ),
    h(
      'nav',
      { class: 'mobile-tabs', 'aria-label': 'Разделы партии' },
      mobileTab(app, 'game', 'flag', 'Партия'),
      mobileTab(app, 'players', 'users', 'Досье'),
      mobileTab(app, 'log', 'file-text', 'Протокол'),
    ),
    app.playerModalId ? playerModal(app, state) : null,
  );
}

function phaseStamp(state: GameState): string {
  switch (state.phase) {
    case 'deal':
      return 'РАЗДАЧА';
    case 'night':
      return `НОЧЬ ${state.night}`;
    case 'morning':
      return `УТРО ${state.night}`;
    case 'day':
      return `ДЕНЬ ${state.day}`;
    case 'vote':
      return 'ГОЛОСОВАНИЕ';
    case 'verdict':
      return 'ПРИГОВОР';
    case 'ended':
      return 'ИТОГ';
    default:
      return 'СТОЛ';
  }
}

function phaseSub(state: GameState): string {
  switch (state.phase) {
    case 'morning':
      return 'Город просыпается';
    case 'day':
      return 'Обсуждение';
    case 'vote':
      return 'Один голос у каждого';
    case 'verdict':
      return 'Решение города';
    case 'ended':
      return 'Дело закрыто';
    case 'deal':
      return 'Карты ролей';
    default:
      return 'Партия идёт';
  }
}

function netLabel(app: App): string {
  if (app.status === 'online') return 'комната на связи';
  if (app.status === 'reconnecting') return 'переподключение';
  if (app.status === 'connecting') return 'подключение';
  return 'нет связи';
}

function mobileTab(app: App, tab: 'game' | 'players' | 'log', iconName: string, label: string): HTMLElement {
  return h(
    'button',
    {
      class: `mobile-tab${app.tab === tab ? ' is-active' : ''}`,
      type: 'button',
      onclick: () => app.setTab(tab),
    },
    icon(iconName, 19),
    h('span', { text: label }),
  );
}

function playersDock(app: App, state: GameState): HTMLElement {
  return h(
    'aside',
    { class: 'dock players-dock' },
    h(
      'header',
      { class: 'dock-head' },
      h('h2', { class: 'dock-title' }, icon('users', 17), 'Досье'),
      h(
        'button',
        {
          class: 'icon-btn icon-btn--dark icon-btn--small',
          type: 'button',
          title: app.rolesHidden ? 'Показать роли' : 'Скрыть роли',
          'aria-pressed': app.rolesHidden ? 'true' : 'false',
          onclick: () => app.toggleRoles(),
        },
        icon(app.rolesHidden ? 'lock' : 'eye', 16),
      ),
    ),
    h(
      'div',
      { class: 'pcard-list' },
      ...state.players.map((player, index) => playerCard(app, state, player, index)),
    ),
    h(
      'footer',
      { class: 'dock-foot' },
      icon('info', 14),
      h('span', { text: 'Нажмите на карточку, чтобы вернуть игрока, вывести его или показать роль.' }),
    ),
  );
}

function playerCard(app: App, state: GameState, player: Player, index: number): HTMLElement {
  const isActor = state.phase === 'night' && currentActor(state)?.id === player.id;
  const voted = state.phase === 'vote' && state.votes[player.id] !== undefined;
  const deadStamp =
    !player.alive && player.deathCause === 'lynch'
      ? 'КАЗНЁН'
      : !player.alive
        ? 'ВЫБЫЛ'
        : null;
  return h(
    'button',
    {
      class: `pcard${player.alive ? '' : ' pcard--dead'}${isActor ? ' is-actor' : ''}${
        voted ? ' is-voted' : ''
      }`,
      type: 'button',
      onclick: () => app.openPlayer(player.id),
      'aria-label': `${player.name}, ${roleName(player.role)}, ${
        player.alive ? 'жив' : 'выбыл'
      }. Открыть досье.`,
    },
    h('span', { class: 'pcard-seat', text: String(index + 1).padStart(2, '0') }),
    portrait(player.name, 'sm'),
    h(
      'span',
      { class: 'pcard-main' },
      h(
        'span',
        { class: 'pcard-name-row' },
        h('b', { class: 'pcard-name', text: player.name }),
        player.kind !== 'online' && player.kind !== 'local'
          ? h('span', { class: 'pcard-kind', title: kindLabel(player.kind) }, icon(player.kind === 'bot' ? 'bot' : 'user', 12))
          : h('span', {
              class: `pcard-net ${player.connected ? 'is-on' : 'is-off'}`,
              title: player.connected ? 'на связи' : 'не в сети',
            }),
      ),
      h(
        'span',
        { class: 'pcard-role' },
        roleChip(player.role, app.rolesHidden),
        isActor ? h('span', { class: 'pcard-turn', text: 'ход' }) : null,
      ),
    ),
    deadStamp ? h('span', { class: 'pcard-stamp', text: deadStamp }) : null,
    voted ? h('span', { class: 'pcard-check' }, icon('check', 12)) : null,
  );
}

function logDock(app: App, state: GameState): HTMLElement {
  const entries = [...state.log].reverse().slice(0, 90);
  return h(
    'aside',
    { class: 'dock log-dock' },
    h(
      'header',
      { class: 'dock-head' },
      h('h2', { class: 'dock-title' }, icon('file-text', 17), 'Протокол'),
      h(
        'button',
        {
          class: 'icon-btn icon-btn--dark icon-btn--small',
          type: 'button',
          title: 'Скачать протокол',
          'aria-label': 'Скачать протокол',
          onclick: () => app.downloadLog(),
        },
        icon('download', 16),
      ),
    ),
    h(
      'div',
      { class: 'log-list' },
      ...entries.map((entry) =>
        h(
          'div',
          { class: `log-entry log-entry--${entry.kind}${entry.secret ? ' is-secret' : ''}` },
          h('span', { class: 'log-time', text: fmtTime(entry.at) }),
          h(
            'div',
            { class: 'log-text' },
            entry.secret ? h('span', { class: 'log-tag', text: 'только ведущий' }) : null,
            h('span', { text: entry.text }),
          ),
        ),
      ),
    ),
    h(
      'footer',
      { class: 'dock-foot log-legend' },
      h('span', { class: 'legend-dot legend-dot--secret' }),
      h('span', { text: 'Красная метка — запись скрыта от игроков.' }),
    ),
  );
}

export function phasePanel(app: App, state: GameState): HTMLElement {
  if (state.phase === 'deal') return dealPanel(app, state);
  if (state.phase === 'night') return nightPanel(app, state);
  if (state.phase === 'morning') return morningPanel(app, state);
  if (state.phase === 'day') return dayPanel(app, state);
  if (state.phase === 'vote') return votePanel(app, state);
  if (state.phase === 'verdict') return verdictPanel(app, state);
  if (state.phase === 'ended') return endedPanel(app, state);
  return h('section', { class: 'phase' });
}

function phaseHead(kicker: string, title: string, lead?: string): HTMLElement {
  return h(
    'header',
    { class: 'phase-head' },
    h('span', { class: 'kicker', text: kicker }),
    h('h1', { class: 'phase-title', text: title }),
    lead ? h('p', { class: 'phase-lead', text: lead }) : null,
  );
}

function dealPanel(app: App, state: GameState): HTMLElement {
  const player = dealPlayer(state);
  const done = dealComplete(state);
  const index = Math.min(state.dealIndex, state.players.length);
  return h(
    'section',
    { class: 'phase' },
    phaseHead(
      'Раздача ролей',
      done ? 'Карты на руках' : 'Передайте устройство',
      done
        ? 'Все роли показаны. Проверьте, что никто не подсмотрел, и начинайте первую ночь.'
        : 'Каждый игрок открывает только свою карту. После просмотра устройство переходит дальше.',
    ),
    h(
      'div',
      { class: 'deal-board' },
      h(
        'div',
        { class: 'deal-progress' },
        h('b', { text: `${index} / ${state.players.length}` }),
        h('span', { text: 'карт открыто' }),
        h('i', { style: `--progress:${Math.round((state.dealIndex / state.players.length) * 100)}%` }),
      ),
      done
        ? h(
            'div',
            { class: 'deal-done' },
            icon('check', 30),
            h('b', { text: 'Все роли розданы' }),
            h(
              'button',
              { class: 'btn btn--red btn--lg', type: 'button', onclick: () => app.startFirstNight() },
              icon('moon', 18),
              'Начать ночь 1',
            ),
          )
        : h(
            'div',
            { class: 'deal-current' },
            h('span', { class: 'kicker', text: 'Следующий' }),
            h('h2', { class: 'deal-name', text: player?.name ?? '—' }),
            h('p', { class: 'deal-hint', text: 'Убедитесь, что остальные не смотрят на экран.' }),
            h(
              'div',
              { class: 'phase-actions' },
              h(
                'button',
                { class: 'btn btn--primary btn--lg', type: 'button', onclick: () => app.revealDealRole() },
                icon('eye', 18),
                'Показать карту',
              ),
              h(
                'button',
                { class: 'btn btn--ghost', type: 'button', onclick: () => app.advanceDeal() },
                'Пропустить',
              ),
            ),
          ),
    ),
    h(
      'div',
      { class: 'secret-note' },
      icon('lock', 15),
      h('span', { text: 'Ведущий уже видит роли в досье слева. Не показывайте этот экран столу во время раздачи.' }),
    ),
    adminTools(app, state),
  );
}

function nightPanel(app: App, state: GameState): HTMLElement {
  const step = state.nightStep;
  if (!step) {
    return h(
      'section',
      { class: 'phase' },
      phaseHead('Ночь', 'Тишина', 'Все ходы сделаны. Пора будить город.'),
      h(
        'button',
        { class: 'btn btn--primary btn--lg', type: 'button', onclick: () => app.advanceNight() },
        icon('sun', 18),
        'Завершить ночь',
      ),
    );
  }
  const actor = currentActor(state);
  const meta = STEP_META[step];
  const targets = targetsForCurrentStep(state);
  const selected = state.picks[step];
  const check = state.checks.find(
    (c) =>
      c.night === state.night &&
      c.actorId === actor?.id &&
      c.kind === (step === 'donCheck' ? 'don' : 'sheriff'),
  );
  const steps = nightSteps(state);
  const currentIndex = steps.indexOf(step);

  return h(
    'section',
    { class: 'phase phase--night' },
    phaseHead(`Ночь ${state.night}`, meta.title, meta.hint),
    h(
      'div',
      { class: 'night-order' },
      ...steps.map((key, index) => {
        const player = currentActorFor(state, key);
        return h(
          'span',
          {
            class: `night-step${index < currentIndex ? ' is-done' : ''}${
              index === currentIndex ? ' is-current' : ''
            }`,
          },
          icon(index < currentIndex ? 'check' : STEP_META[key].short === 'Мафия' ? 'venetian-mask' : 'moon', 14),
          h('b', { text: STEP_META[key].short }),
          app.rolesHidden || !player ? null : h('i', { text: player.name }),
        );
      }),
    ),
    h(
      'div',
      { class: 'actor-line' },
      portrait(actor?.name ?? '?', 'sm'),
      h(
        'div',
        null,
        h('span', { class: 'actor-label', text: 'Ход делает' }),
        h('b', { class: 'actor-name', text: actor?.name ?? '—' }),
        h(
          'span',
          { class: 'actor-note' },
          actor?.kind === 'online'
            ? actor.connected
              ? 'на своём телефоне · ведущий может выбрать за него'
              : 'не в сети · выберите за него'
            : actor?.kind === 'bot'
              ? 'бот выберет сам'
              : 'гость за столом · выбор вносит ведущий',
        ),
      ),
      app.rolesHidden ? null : roleChip(actor?.role ?? null, false),
    ),
    targets.length > 0
      ? h(
          'div',
          { class: 'target-grid' },
          ...targets.map((target) =>
            h(
              'button',
              {
                class: `target${selected === target.id ? ' is-selected' : ''}`,
                type: 'button',
                onclick: () => app.selectTarget(target.id),
              },
              portrait(target.name, 'sm'),
              h(
                'span',
                { class: 'target-text' },
                h('b', { text: target.name }),
                app.rolesHidden
                  ? null
                  : h('span', { class: 'target-role' }, roleChip(target.role, false)),
              ),
              selected === target.id ? h('span', { class: 'target-mark' }, icon('check', 14)) : null,
            ),
          ),
        )
      : h('p', { class: 'empty-line', text: 'Для этого хода нет доступных целей.' }),
    check
      ? h(
          'div',
          { class: `check-result check-result--${check.result}` },
          icon(check.result === 'blocked' ? 'lock' : check.result === 'mafia' || check.result === 'sheriff' ? 'alert-triangle' : 'check', 18),
          h(
            'div',
            null,
            h('span', { class: 'check-label', text: step === 'donCheck' ? 'Дон проверил' : 'Комиссар проверил' }),
            h('b', { text: `${state.players.find((p) => p.id === check.targetId)?.name ?? '—'} — ${checkText(check)}` }),
          ),
        )
      : null,
    h(
      'div',
      { class: 'phase-actions phase-actions--split' },
      h(
        'button',
        { class: 'btn btn--primary btn--lg', type: 'button', onclick: () => app.advanceNight() },
        'Дальше',
        icon('chevron-right', 17),
      ),
      h(
        'label',
        { class: 'switch switch--inline switch--compact' },
        h('input', {
          type: 'checkbox',
          checked: state.settings.autoAdvance,
          onchange: () => app.toggleAutoAdvance(),
        }),
        h('span', { class: 'switch-track', 'aria-hidden': 'true' }),
        h('span', { class: 'switch-text' }, h('b', { text: 'Автоход' })),
      ),
    ),
    selected
      ? h('p', { class: 'phase-footnote' }, icon('info', 14), 'Выбор записан. «Дальше» передаст ход следующей роли.')
      : h(
          'p',
          { class: 'phase-footnote' },
          icon('alert-triangle', 14),
          'Цель не выбрана. «Дальше» пропустит этот ход без действия.',
        ),
    picksNote(state),
    adminTools(app, state),
  );
}

function currentActorFor(state: GameState, key: keyof typeof STEP_META): Player | null {
  // Local import-free helper: mirrors engine.actorForStep without exposing internals.
  if (key === 'mafia') {
    return (
      state.players.find((p) => p.alive && p.role === 'don') ??
      state.players.find((p) => p.alive && p.role === 'mafia') ??
      null
    );
  }
  const role: RoleId =
    key === 'harlot'
      ? 'harlot'
      : key === 'donCheck'
        ? 'don'
        : key === 'doctor'
          ? 'doctor'
          : key === 'sheriff'
            ? 'sheriff'
            : 'maniac';
  return state.players.find((p) => p.alive && p.role === role) ?? null;
}

function picksNote(state: GameState): HTMLElement {
  const lines: string[] = [];
  if (state.picks.harlot) {
    lines.push(`Путана → ${state.players.find((p) => p.id === state.picks.harlot)?.name ?? '—'}`);
  }
  if (state.picks.bodyguard) {
    lines.push(`Телохранитель → ${state.players.find((p) => p.id === state.picks.bodyguard)?.name ?? '—'}`);
  }
  if (state.picks.mafia) {
    lines.push(`Мафия → ${state.players.find((p) => p.id === state.picks.mafia)?.name ?? '—'}`);
  }
  if (state.picks.donCheck) {
    lines.push(`Дон проверяет → ${state.players.find((p) => p.id === state.picks.donCheck)?.name ?? '—'}`);
  }
  if (state.picks.doctor) {
    lines.push(`Доктор → ${state.players.find((p) => p.id === state.picks.doctor)?.name ?? '—'}`);
  }
  if (state.picks.lawyer) {
    lines.push(`Адвокат → ${state.players.find((p) => p.id === state.picks.lawyer)?.name ?? '—'}`);
  }
  if (state.picks.sheriff) {
    lines.push(`Комиссар проверяет → ${state.players.find((p) => p.id === state.picks.sheriff)?.name ?? '—'}`);
  }
  if (state.picks.maniac) {
    lines.push(`Маньяк → ${state.players.find((p) => p.id === state.picks.maniac)?.name ?? '—'}`);
  }
  return h(
    'details',
    { class: 'secret-box' },
    h('summary', null, icon('lock', 15), 'Ночные записи ведущего', h('span', { class: 'secret-count', text: String(lines.length) })),
    lines.length > 0
      ? h('ul', { class: 'secret-list' }, ...lines.map((line) => h('li', { text: line })))
      : h('p', { class: 'secret-empty', text: 'Пока ни одного выбора.' }),
  );
}

function morningPanel(app: App, state: GameState): HTMLElement {
  const deaths = state.lastNightDeaths
    .map((id) => state.players.find((p) => p.id === id))
    .filter((p): p is Player => !!p);
  return h(
    'section',
    { class: 'phase' },
    phaseHead(
      `Утро ${state.night}`,
      deaths.length > 0 ? 'Город недосчитался' : 'Все проснулись',
      deaths.length > 0
        ? 'Объявите погибших и вскройте их роли. Затем начинайте обсуждение.'
        : 'Этой ночью никто не погиб. Доктор или удача сделали своё дело.',
    ),
    deaths.length > 0
      ? h(
          'div',
          { class: 'death-list' },
          ...deaths.map((player) =>
            h(
              'div',
              { class: 'death-row' },
              portrait(player.name, 'md'),
              h(
                'div',
                { class: 'death-main' },
                h('b', { text: player.name }),
                h('span', { text: roleName(player.role) }),
                h('i', { text: causeLabel(player.deathCause) }),
              ),
              stamp('ВСКРЫТО', 'red'),
            ),
          ),
        )
      : h(
          'div',
          { class: 'calm-card' },
          icon('sun', 34),
          h('b', { text: 'Никто не погиб' }),
          h('p', { text: 'Город просыпается в полном составе.' }),
        ),
    h(
      'div',
      { class: 'secret-note' },
      icon('lock', 15),
      h('div', null, h('b', { text: 'Только для ведущего' }), h('p', { text: nightSummary(state) })),
    ),
    h(
      'div',
      { class: 'phase-actions' },
      h(
        'button',
        { class: 'btn btn--red btn--lg', type: 'button', onclick: () => app.startDay() },
        icon('sun', 18),
        'Начать день',
      ),
    ),
    adminTools(app, state),
  );
}

function nightSummary(state: GameState): string {
  const parts: string[] = [];
  const name = (id: string | null) => state.players.find((p) => p.id === id)?.name ?? '—';
  if (state.outcome?.blockedId) parts.push(`Путана блокировала: ${name(state.outcome.blockedId)}.`);
  if (state.outcome?.savedId) parts.push(`Доктор спас: ${name(state.outcome.savedId)}.`);
  if (state.outcome?.bodyguardTarget) {
    parts.push(
      state.outcome.bodyguardSavedId
        ? `Телохранитель спас: ${name(state.outcome.bodyguardSavedId)}.`
        : `Телохранитель охранял: ${name(state.outcome.bodyguardTarget)}.`,
    );
  }
  if (state.outcome?.lawyerTarget) {
    parts.push(`Адвокат защитил от казни: ${name(state.outcome.lawyerTarget)}.`);
  }
  if (state.outcome?.donCheck) {
    parts.push(
      `Дон проверил: ${name(state.outcome.donCheck.targetId)} — ${
        state.outcome.donCheck.result === 'sheriff' ? 'комиссар' : state.outcome.donCheck.result === 'blocked' ? 'ход заблокирован' : 'не комиссар'
      }.`,
    );
  }
  if (state.outcome?.sheriffCheck) {
    parts.push(
      `Комиссар проверил: ${name(state.outcome.sheriffCheck.targetId)} — ${
        state.outcome.sheriffCheck.result === 'mafia' ? 'мафия' : state.outcome.sheriffCheck.result === 'blocked' ? 'ход заблокирован' : 'не мафия'
      }.`,
    );
  }
  if (parts.length === 0) return 'Ночных действий не зафиксировано.';
  return parts.join(' ');
}

function dayPanel(app: App, state: GameState): HTMLElement {
  return h(
    'section',
    { class: 'phase' },
    phaseHead(
      `День ${state.day}`,
      'Слово за столом',
      'Дайте игрокам высказаться. Таймер можно поставить на паузу, сбросить или убрать.',
    ),
    timerBlock(app, state, 'Обсуждение'),
    h(
      'div',
      { class: 'day-grid' },
      h(
        'div',
        { class: 'day-card' },
        h('span', { class: 'kicker', text: 'За столом' }),
        h('b', { class: 'day-number', text: String(alivePlayers(state).length) }),
        h('span', { class: 'day-caption', text: `${pluralRu(alivePlayers(state).length, ['живой', 'живых', 'живых'])} из ${state.players.length}` }),
      ),
      h(
        'div',
        { class: 'day-card day-card--wide' },
        h('span', { class: 'kicker', text: 'После ночи' }),
        state.lastNightDeaths.length > 0
          ? h(
              'p',
              { class: 'day-note' },
              `Погибли: ${state.lastNightDeaths
                .map((id) => state.players.find((p) => p.id === id)?.name)
                .filter(Boolean)
                .join(', ')}.`,
            )
          : h('p', { class: 'day-note', text: 'Потерь нет. Можно начинать с вопросов к тихим игрокам.' }),
        h(
          'p',
          { class: 'day-note day-note--muted' },
          'Не подсказывайте роли и не показывайте экран ведущего. Всё, что нужно городу, прозвучит вслух.',
        ),
      ),
    ),
    h(
      'div',
      { class: 'phase-actions' },
      h(
        'button',
        { class: 'btn btn--red btn--lg', type: 'button', onclick: () => app.startVote() },
        icon('gavel', 18),
        'К голосованию',
      ),
    ),
    adminTools(app, state),
  );
}

function timerBlock(app: App, state: GameState, label: string): HTMLElement {
  const timer = state.timer;
  return h(
    'div',
    { class: 'timer-panel' },
    h(
      'div',
      { class: 'timer-main' },
      h('span', { class: 'timer-label', text: label }),
      timerNode(timer),
    ),
    h(
      'div',
      { class: 'timer-actions' },
      timer
        ? h(
            'button',
            {
              class: 'btn btn--small btn--outline',
              type: 'button',
              onclick: () => (timer.running ? app.pauseTimer() : app.resumeTimer()),
            },
            icon(timer.running ? 'pause' : 'play', 15),
            timer.running ? 'Пауза' : 'Продолжить',
          )
        : null,
      timer
        ? h(
            'button',
            {
              class: 'btn btn--small btn--ghost',
              type: 'button',
              onclick: () => app.resetTimer(),
            },
            icon('rotate-ccw', 15),
            'Сброс',
          )
        : null,
      timer
        ? h(
            'button',
            {
              class: 'btn btn--small btn--ghost',
              type: 'button',
              onclick: () => app.clearTimer(),
            },
            'Убрать',
          )
        : null,
    ),
  );
}

function votePanel(app: App, state: GameState): HTMLElement {
  const alive = alivePlayers(state);
  const counts = allVotesIn(state) ? state.voteResult?.counts ?? liveCounts(state) : liveCounts(state);
  const max = Math.max(1, ...Object.values(counts));
  const votedCount = Object.keys(state.votes).filter(
    (id) => state.players.find((p) => p.id === id)?.alive,
  ).length;
  return h(
    'section',
    { class: 'phase' },
    phaseHead(
      'Голосование',
      'Кого город оставляет без ужина',
      'Один голос у каждого живого. При равенстве голосов никто не выбывает. Ведущий может поправить голос гостя.',
    ),
    h(
      'div',
      { class: 'vote-top' },
      h(
        'div',
        { class: 'vote-progress' },
        h('b', { text: `${votedCount} / ${alive.length}` }),
        h('span', { text: 'голосов получено' }),
      ),
      state.timer ? h('span', { class: 'vote-timer' }, icon('clock', 14), timerNode(state.timer)) : null,
    ),
    h(
      'div',
      { class: 'vote-board' },
      ...alive.map((voter) => {
        const current = state.votes[voter.id] ?? '';
        const select = h(
          'select',
          {
            class: 'field field--select vote-select',
            'aria-label': `Голос ${voter.name}`,
            onchange: (event: Event) => {
              const value = (event.currentTarget as HTMLSelectElement).value;
              app.setVote(voter.id, value === '' ? null : value);
            },
          },
          h('option', { value: '' }, '— не голосовал'),
          h('option', { value: 'skip' }, 'воздержаться'),
          ...alive
            .filter((p) => p.id !== voter.id)
            .map((p) => h('option', { value: p.id }, p.name)),
        );
        select.value = current;
        return h(
          'label',
          { class: `vote-row${current ? ' is-set' : ''}` },
          portrait(voter.name, 'sm'),
          h(
            'span',
            { class: 'vote-voter' },
            h('b', { text: voter.name }),
            h('span', { class: `vote-kind${voter.kind === 'online' && !voter.connected ? ' is-off' : ''}` }, kindLabel(voter.kind)),
          ),
          select,
        );
      }),
    ),
    h(
      'div',
      { class: 'vote-counts' },
      ...Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .map(([id, count]) => {
          const player = state.players.find((p) => p.id === id);
          if (!player) return null;
          return h(
            'div',
            { class: 'count-row' },
            h('span', { class: 'count-name', text: player.name }),
            h(
              'span',
              { class: 'count-bar' },
              h('i', { style: `width:${Math.round((count / max) * 100)}%` }),
            ),
            h('b', { class: 'count-value', text: String(count) }),
          );
        }),
    ),
    h(
      'div',
      { class: 'phase-actions' },
      h(
        'button',
        { class: 'btn btn--red btn--lg', type: 'button', onclick: () => app.closeVote() },
        icon('gavel', 18),
        'Закрыть голосование',
      ),
      allVotesIn(state)
        ? h('span', { class: 'phase-hint phase-hint--ok' }, icon('check', 15), 'Все голоса получены — можно закрывать.')
        : h('span', { class: 'phase-hint' }, icon('clock', 15), 'Ждём остальных или закройте вручную.'),
    ),
    adminTools(app, state),
  );
}

function liveCounts(state: GameState): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const p of alivePlayers(state)) counts[p.id] = 0;
  for (const [voterId, target] of Object.entries(state.votes)) {
    const voter = state.players.find((p) => p.id === voterId);
    if (!voter?.alive) continue;
    const weight = voter.role === 'mayor' ? 2 : 1;
    if (target !== 'skip' && counts[target] !== undefined) counts[target] += weight;
  }
  return counts;
}

function verdictPanel(app: App, state: GameState): HTMLElement {
  const result = state.voteResult;
  const target = state.players.find((p) => p.id === result?.lynchedId) ?? null;
  const saved = state.players.find((p) => p.id === result?.savedByLawyer) ?? null;
  return h(
    'section',
    { class: 'phase' },
    phaseHead(
      'Приговор',
      state.verdictApplied
        ? 'Приговор оглашён'
        : saved
          ? `Адвокат спас: ${saved.name}`
          : result?.tie
            ? 'Голоса разделились'
            : target
              ? `Казнить: ${target.name}`
              : 'Никого не казнить',
      state.verdictApplied
        ? 'Событие записано в протокол. Можно начинать следующую ночь.'
        : 'Проверьте подсчёт и объявите решение города. Ведущий может помиловать игрока.',
    ),
    result
      ? h(
          'div',
          { class: 'verdict-card' },
          h(
            'div',
            { class: 'verdict-head' },
            h('span', { class: 'kicker', text: 'Итог голосования' }),
            result.tie
              ? stamp('РАВЕНСТВО', 'brass')
              : target
                ? stamp('КАЗНЬ', 'red')
                : stamp('БЕЗ КАЗНИ', 'green'),
          ),
          h(
            'div',
            { class: 'verdict-counts' },
            ...Object.entries(result.counts)
              .sort((a, b) => b[1] - a[1])
              .map(([id, count]) => {
                const player = state.players.find((p) => p.id === id);
                return h(
                  'div',
                  { class: `verdict-row${id === result.lynchedId ? ' is-target' : ''}` },
                  h('span', { text: player?.name ?? '—' }),
                  h('b', { text: `${count}` }),
                );
              }),
            result.abstained > 0
              ? h(
                  'div',
                  { class: 'verdict-row verdict-row--muted' },
                  h('span', { text: 'Воздержались' }),
                  h('b', { text: String(result.abstained) }),
                )
              : null,
          ),
          target
            ? h(
                'div',
                { class: 'verdict-target' },
                portrait(target.name, 'md'),
                h(
                  'div',
                  null,
                  h('b', { text: target.name }),
                  h('span', { text: roleName(target.role) }),
                  h('i', { text: `${result.counts[target.id] ?? 0} голосов` }),
                ),
                roleChip(target.role, app.rolesHidden),
              )
            : null,
        )
      : h('p', { class: 'empty-line', text: 'Голосование ещё не закрыто.' }),
    !state.verdictApplied
      ? h(
          'div',
          { class: 'phase-actions' },
          target
            ? h(
                'button',
                { class: 'btn btn--red btn--lg', type: 'button', onclick: () => app.applyVerdict(false) },
                icon('gavel', 18),
                'Огласить приговор',
              )
            : h(
                'button',
                { class: 'btn btn--primary btn--lg', type: 'button', onclick: () => app.applyVerdict(false) },
                'Продолжить без казни',
              ),
          target
            ? h(
                'button',
                { class: 'btn btn--outline', type: 'button', onclick: () => app.applyVerdict(true) },
                'Помиловать',
              )
            : null,
        )
      : state.winner
        ? null
        : h(
            'div',
            { class: 'phase-actions' },
            h(
              'button',
              { class: 'btn btn--red btn--lg', type: 'button', onclick: () => app.beginNextNight() },
              icon('moon', 18),
              `Начать ночь ${state.night + 1}`,
            ),
          ),
    adminTools(app, state),
  );
}

function endedPanel(app: App, state: GameState): HTMLElement {
  const team = state.winner;
  const title =
    team === 'city'
      ? 'Город выстоял'
      : team === 'mafia'
        ? 'Мафия взяла город'
        : team === 'jester'
          ? 'Шут добился своего'
          : 'Маньяк остался один';
  const lead =
    team === 'city'
      ? 'Все мафиози и маньяк устранены. Дело закрыто, улицы снова принадлежат городу.'
      : team === 'mafia'
        ? 'Чёрная семья сравнялась силами с городом. Сопротивляться больше некому.'
        : team === 'jester'
          ? 'Город казнил шута — а он только этого и ждал. Партия окончена его победой.'
          : 'Одиночка дождался своего часа и остался один против одного.';
  return h(
    'section',
    { class: `phase phase--ended phase--ended-${team ?? 'city'}` },
    h('span', { class: 'end-kicker', text: 'Партия окончена' }),
    h('h1', { class: 'end-title', text: title }),
    h('p', { class: 'end-lead', text: lead }),
    stamp(teamName(team ?? 'city').toUpperCase(), team === 'city' ? 'green' : team === 'mafia' ? 'red' : team === 'maniac' ? 'brass' : 'brass', 'stamp--big'),
    h(
      'div',
      { class: 'end-grid' },
      ...state.players.map((player) =>
        h(
          'div',
          { class: `end-player${player.role && isMafiaRole(player.role) ? ' is-black' : ''}` },
          portrait(player.name, 'sm'),
          h(
            'div',
            { class: 'end-player-main' },
            h('b', { text: player.name }),
            h('span', { text: roleName(player.role) }),
          ),
          h('i', {
            class: player.alive ? 'is-alive' : 'is-dead',
            text: player.alive ? 'жив' : causeLabel(player.deathCause),
          }),
        ),
      ),
    ),
    h(
      'div',
      { class: 'phase-actions' },
      h(
        'button',
        { class: 'btn btn--red btn--lg', type: 'button', onclick: () => app.resetGame() },
        icon('rotate-ccw', 18),
        'Сыграть ещё',
      ),
      h(
        'button',
        { class: 'btn btn--outline', type: 'button', onclick: () => app.downloadLog() },
        icon('download', 17),
        'Скачать протокол',
      ),
      h(
        'button',
        { class: 'btn btn--ghost', type: 'button', onclick: () => app.leave() },
        state.mode === 'online' ? 'Закрыть комнату' : 'Выйти',
      ),
    ),
    h(
      'p',
      { class: 'end-note' },
      state.mode === 'online'
        ? 'Игроки остаются в комнате. После «Сыграть ещё» можно раздать роли заново без новых подключений.'
        : 'Новая партия сохранит имена за столом. Роли будут розданы заново.',
    ),
    adminTools(app, state),
  );
}

function adminTools(app: App, state: GameState): HTMLElement {
  return h(
    'details',
    { class: 'admin-tools' },
    h('summary', null, icon('settings-2', 15), 'Управление ведущего'),
    h(
      'div',
      { class: 'admin-grid' },
      h(
        'div',
        { class: 'admin-group' },
        h('span', { class: 'admin-label', text: 'Партия' }),
        state.phase !== 'ended'
          ? h(
              'button',
              { class: 'btn btn--small btn--outline', type: 'button', onclick: () => app.resetGame() },
              'Сбросить в лобби',
            )
          : null,
        h(
          'button',
          { class: 'btn btn--small btn--outline', type: 'button', onclick: () => app.downloadLog() },
          'Скачать протокол',
        ),
      ),
      state.phase !== 'ended'
        ? h(
            'div',
            { class: 'admin-group' },
            h('span', { class: 'admin-label', text: 'Завершить досрочно' }),
            h(
              'div',
              { class: 'admin-end-buttons' },
              h(
                'button',
                { class: 'btn btn--small btn--outline', type: 'button', onclick: () => app.forceEnd('city') },
                'Победа города',
              ),
              h(
                'button',
                { class: 'btn btn--small btn--outline', type: 'button', onclick: () => app.forceEnd('mafia') },
                'Победа мафии',
              ),
              h(
                'button',
                { class: 'btn btn--small btn--outline', type: 'button', onclick: () => app.forceEnd('maniac') },
                'Победа маньяка',
              ),
            ),
          )
        : null,
    ),
  );
}

export function playerModal(app: App, state: GameState): HTMLElement {
  const player = state.players.find((p) => p.id === app.playerModalId);
  if (!player) return h('div');
  const checks = state.checks.filter((c) => c.actorId === player.id);
  const teammates =
    player.role && isMafiaRole(player.role)
      ? state.players
          .filter((p) => p.id !== player.id && isMafiaRole(p.role))
          .map((p) => ({ id: p.id, name: p.name, alive: p.alive }))
      : [];
  return h(
    'div',
    {
      class: 'overlay overlay--center',
      onclick: (event: Event) => {
        if (event.target === event.currentTarget) app.closePlayer();
      },
    },
    h(
      'article',
      { class: 'dialog paper player-file', role: 'dialog', 'aria-modal': 'true' },
      h(
        'header',
        { class: 'player-file-head' },
        h(
          'div',
          { class: 'player-file-id' },
          h('span', { class: 'kicker', text: 'Личное дело' }),
          h('b', { text: player.name }),
          h(
            'span',
            { class: 'player-file-meta' },
            kindLabel(player.kind),
            ' · ',
            player.alive ? 'жив' : causeLabel(player.deathCause),
          ),
        ),
        h(
          'button',
          { class: 'icon-btn icon-btn--dark', type: 'button', 'aria-label': 'Закрыть', onclick: () => app.closePlayer() },
          icon('x', 20),
        ),
      ),
      h(
        'div',
        { class: 'player-file-body' },
        h('div', { class: 'player-file-portrait' }, portrait(player.name, 'lg')),
        h(
          'div',
          { class: 'player-file-role' },
          h('span', { class: 'kicker', text: 'Роль' }),
          h('h2', { text: roleName(player.role) }),
          player.role
            ? h(
                'p',
                { class: 'player-file-team' },
                h(
                  'span',
                  { class: `team-tag team-tag--${ROLES[player.role].team}` },
                  ROLES[player.role].teamLabel,
                ),
                h('span', { text: ROLES[player.role].tagline }),
              )
            : null,
          player.role ? h('p', { class: 'player-file-desc', text: ROLES[player.role].description }) : null,
        ),
      ),
      teammates.length > 0
        ? h(
            'div',
            { class: 'player-file-block' },
            h('span', { class: 'role-card-label', text: 'Семья' }),
            h(
              'ul',
              { class: 'role-card-teammates' },
              ...teammates.map((mate) =>
                h(
                  'li',
                  { class: mate.alive ? '' : 'is-dead' },
                  icon('venetian-mask', 14),
                  h('span', { text: mate.name }),
                  h('i', { text: mate.alive ? 'жив' : 'выбыл' }),
                ),
              ),
            ),
          )
        : null,
      checks.length > 0
        ? h(
            'div',
            { class: 'player-file-block' },
            h('span', { class: 'role-card-label', text: 'Проверки' }),
            h(
              'ul',
              { class: 'role-card-checks' },
              ...checks.map((check) =>
                h(
                  'li',
                  { class: `check check--${check.result}` },
                  h('span', { class: 'check-night', text: `Ночь ${check.night}` }),
                  h('span', {
                    class: 'check-target',
                    text: state.players.find((p) => p.id === check.targetId)?.name ?? 'игрок',
                  }),
                  h('b', { class: 'check-result', text: checkText(check) }),
                ),
              ),
            ),
          )
        : null,
      h(
        'div',
        { class: 'player-file-actions' },
        state.phase === 'lobby'
          ? h(
              'button',
              {
                class: 'btn btn--red',
                type: 'button',
                onclick: () => app.removePlayer(player.id),
              },
              icon('trash-2', 16),
              'Убрать со стола',
            )
          : state.phase === 'ended'
            ? h('span', { class: 'player-file-ended', text: 'Партия окончена. Роли вскрыты.' })
            : h(
                'button',
                {
                  class: `btn ${player.alive ? 'btn--outline' : 'btn--primary'}`,
                  type: 'button',
                  onclick: () => app.adminToggleAlive(player.id),
                },
                icon(player.alive ? 'log-out' : 'rotate-ccw', 16),
                player.alive ? 'Вывести из игры' : 'Вернуть в игру',
              ),
        state.mode === 'local' && player.role
          ? h(
              'button',
              { class: 'btn btn--outline', type: 'button', onclick: () => app.showRoleFor(player.id) },
              icon('eye', 16),
              'Показать роль игроку',
            )
          : null,
        h('button', { class: 'btn btn--ghost', type: 'button', onclick: () => app.closePlayer() }, 'Закрыть'),
      ),
    ),
  );
}
