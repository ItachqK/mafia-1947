import type { App } from '../app';
import type { ClientView, Team } from '../game/types';
import { ROLES, isMafiaRole, roleName, teamLabel } from '../game/roles';
import {
  causeLabel,
  checkText,
  fmtTime,
  h,
  icon,
  pluralRu,
  portrait,
  stamp,
  timerNode,
} from '../ui/dom';
import { brand, roleCardContent, rulesButton, soundButton } from './common';

export function playerView(app: App): HTMLElement {
  const view = app.view;
  if (!view) {
    return h(
      'div',
      { class: 'player-shell' },
      h(
        'header',
        { class: 'player-head' },
        brand(),
        h('button', { class: 'icon-btn', type: 'button', onclick: () => app.leave() }, icon('log-out', 18), h('span', { class: 'icon-btn-label', text: 'Выйти' })),
      ),
      h(
        'main',
        { class: 'player-main' },
        h(
          'section',
          { class: 'wait-card paper' },
          icon(app.status === 'error' ? 'wifi-off' : 'hourglass', 30),
          h('h1', { text: app.status === 'error' ? 'Комната недоступна' : 'Подключаемся' }),
          h('p', { text: app.uiError || 'Ищем комнату и ведущего. Это займёт пару секунд.' }),
          h('button', { class: 'btn btn--outline', type: 'button', onclick: () => app.leave() }, 'Вернуться на главную'),
        ),
      ),
    );
  }

  const spectator = view.spectator || !view.self;
  const self = view.self;
  const isLobby = view.phase === 'lobby';
  const inGame = !isLobby && !spectator && self;

  return h(
    'div',
    { class: 'player-shell' },
    h(
      'header',
      { class: 'player-head' },
      brand(),
      h(
        'div',
        { class: 'player-head-actions' },
        view.code ? h('span', { class: 'room-chip room-chip--small' }, icon('fingerprint', 13), view.code) : null,
        soundButton(app),
        rulesButton(app),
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
          h('span', { class: 'icon-btn-label', text: 'Выйти' }),
        ),
      ),
    ),
    app.status !== 'online'
      ? h(
          'div',
          { class: `net-banner net-banner--${app.status}` },
          icon(app.status === 'reconnecting' ? 'rotate-cw' : 'wifi-off', 15),
          h('span', {
            text:
              app.status === 'reconnecting'
                ? 'Связь с ведущим потеряна. Переподключаемся…'
                : app.status === 'error'
                  ? app.uiError || 'Не удалось подключиться к комнате.'
                  : 'Подключаемся к комнате…',
          }),
        )
      : null,
    h(
      'main',
      { class: 'player-main' },
      isLobby
        ? waitingRoom(view, self)
        : spectator
          ? SpectatorView({ view })
          : GamePlayerView({ view, app }),
      h(
        'details',
        { class: 'public-log' },
        h('summary', null, icon('file-text', 15), 'Протокол партии', h('span', { class: 'public-log-count', text: String(view.log.length) })),
        h(
          'div',
          { class: 'public-log-list' },
          ...view.log
            .slice(-40)
            .reverse()
            .map((entry) =>
              h(
                'div',
                { class: `log-entry log-entry--${entry.kind}` },
                h('span', { class: 'log-time', text: fmtTime(entry.at) }),
                h('span', { class: 'log-text', text: entry.text }),
              ),
            ),
        ),
      ),
      inGame
        ? h(
            'button',
            { class: 'role-peek', type: 'button', onclick: () => app.openRoleModal() },
            icon('eye', 16),
            'Открыть свою карту',
          )
        : null,
      h('p', { class: 'player-foot' }, 'Не передавайте телефон соседу. Ведущий видит все роли, вы — только свою.'),
    ),
    ...playerOverlays(app),
  );
}

export function playerOverlays(app: App): HTMLElement[] {
  const view = app.view;
  if (!view) return [];
  const overlays: HTMLElement[] = [];
  if (app.roleIntroOpen && view.self && view.self.role) {
    overlays.push(
      h(
        'div',
        { class: 'overlay overlay--role' },
        roleCardContent({
          name: view.self.name,
          role: view.self.role,
          kicker: 'Ваша роль в этой партии',
          buttonLabel: 'Запомнить роль',
          note: 'Закройте карту, когда запомните. Соседи не должны видеть экран; если рядом кто-то есть, наденьте наушники или нажмите «Стоп».',
          checks: view.self.checks,
          teammates: view.self.teammates,
          playerNames: namesMap(view),
          seat: view.players.findIndex((p) => p.id === view.self?.id) + 1,
          onClose: () => app.closeRoleIntro(),
        }),
      ),
    );
  }
  if (app.roleModalOpen && view.self) {
    overlays.push(
      h(
        'div',
        {
          class: 'overlay overlay--role',
          onclick: (event: Event) => {
            if (event.target === event.currentTarget) app.closeRoleModal();
          },
        },
        roleCardContent({
          name: view.self.name,
          role: view.self.role,
          kicker: 'Ваша карта',
          buttonLabel: 'Скрыть',
          checks: view.self.checks,
          teammates: view.self.teammates,
          playerNames: namesMap(view),
          seat: view.players.findIndex((p) => p.id === view.self?.id) + 1,
          onClose: () => app.closeRoleModal(),
        }),
      ),
    );
  }
  return overlays;
}

export function GamePlayerView({ view, app }: { view: ClientView; app: App }): HTMLElement {
  const self = view.self;
  if (!self) return h('div');
  const role = ROLES[self.role];
  return h(
    'div',
    { class: 'game-player' },
    h(
      'button',
      {
        class: `role-strip role-strip--${role.team}`,
        type: 'button',
        onclick: () => app.openRoleModal(),
      },
      h(
        'span',
        { class: 'role-strip-main' },
        h('span', { class: 'role-strip-label', text: 'Ваша роль' }),
        h('span', { class: 'role-strip-name' }, icon(role.icon, 16), role.name),
      ),
      h(
        'span',
        { class: 'role-strip-side' },
        h('span', { class: `team-tag team-tag--${role.team}`, text: role.teamLabel }),
        icon('chevron-right', 16),
      ),
    ),
    !self.alive
      ? h(
          'div',
          { class: 'dead-banner' },
          stamp('ВЫБЫЛИ', 'red'),
          h(
            'div',
            null,
            h('b', { text: causeLabel(self.deathCause) }),
            h('span', { text: 'Вы можете смотреть, но не говорить, не голосовать и не действовать ночью.' }),
          ),
        )
      : null,
    phaseContent(view, app),
  );
}

function phaseContent(view: ClientView, app: App): HTMLElement {
  switch (view.phase) {
    case 'night':
      return nightView(view, app);
    case 'morning':
      return morningView(view);
    case 'day':
      return dayView(view);
    case 'vote':
      return voteView(view, app);
    case 'verdict':
      return verdictView(view);
    case 'ended':
      return endedView(view);
    default:
      return h('div');
  }
}

function nightView(view: ClientView, app: App): HTMLElement {
  const self = view.self;
  if (!self) return h('div');
  const action = self.action?.kind === 'night' ? self.action : null;
  const check =
    action && (action.key === 'sheriff' || action.key === 'donCheck')
      ? self.checks.find((c) => c.night === view.night)
      : null;
  const selectedName = action?.selected
    ? view.players.find((p) => p.id === action.selected)?.name
    : null;
  const mafia = isMafiaRole(self.role);

  return h(
    'div',
    { class: 'phase-view' },
    h(
      'section',
      { class: 'phase-banner phase-banner--night' },
      h('span', { class: 'phase-banner-kicker' }, icon('moon', 15), `НОЧЬ ${view.night}`),
      h('h1', { class: 'phase-banner-title', text: action ? action.title : 'Город спит' }),
      h('p', {
        class: 'phase-banner-lead',
        text: action
          ? action.hint
          : self.alive
            ? 'Ждите своей очереди. Если ведущий разбудит вашу роль, здесь появится выбор.'
            : 'Вы наблюдаете за партией.',
      }),
    ),
    action
      ? h(
          'section',
          { class: 'action-card paper' },
          h(
            'div',
            { class: 'action-head' },
            h('span', { class: 'kicker', text: 'Ваш ход' }),
            check ? stamp('ПРОВЕРКА', 'red', 'stamp--small') : null,
          ),
          h(
            'div',
            { class: 'target-grid target-grid--player' },
            ...action.targets.map((id) => {
              const target = view.players.find((p) => p.id === id);
              if (!target) return null;
              return h(
                'button',
                {
                  class: `target${action.selected === id ? ' is-selected' : ''}`,
                  type: 'button',
                  onclick: () => app.playerTarget(id),
                },
                portrait(target.name, 'sm'),
                h(
                  'span',
                  { class: 'target-text' },
                  h('b', { text: target.name }),
                  target.role && !target.alive ? h('span', { class: 'target-role', text: roleName(target.role) }) : null,
                ),
                action.selected === id ? h('span', { class: 'target-mark' }, icon('check', 14)) : null,
              );
            }),
          ),
          selectedName
            ? h(
                'p',
                { class: 'action-selected' },
                icon('check', 15),
                `Выбор записан: ${selectedName}. До утра его никто не увидит.`,
              )
            : h('p', { class: 'action-hint' }, icon('info', 15), 'Коснитесь имени, чтобы сделать выбор.'),
          check
            ? h(
                'div',
                { class: `check-result check-result--${check.result}` },
                icon(check.result === 'blocked' ? 'lock' : 'scan-eye', 18),
                h(
                  'div',
                  null,
                  h('span', { class: 'check-label', text: 'Результат проверки' }),
                  h('b', {
                    text: `${view.players.find((p) => p.id === check.targetId)?.name ?? '—'} — ${checkText(check)}`,
                  }),
                ),
              )
            : null,
        )
      : self.alive
        ? h(
            'section',
            { class: 'sleep-card paper' },
            icon(mafia ? 'venetian-mask' : 'moon', 30),
            h('h2', { text: mafia ? 'Семья не спит' : 'Ночь идёт' }),
            h('p', {
              text: mafia
                ? 'Дон выбирает жертву. Вы увидите итог утром — и должны будете выглядеть убедительно.'
                : 'Ваша роль молчит этой ночью. Утром слушайте, кто слишком уверен в себе.',
            }),
          )
        : null,
    mafia && self.teammates.length > 0
      ? h(
          'section',
          { class: 'team-card paper' },
          h(
            'header',
            { class: 'team-card-head' },
            icon('venetian-mask', 17),
            h('span', { text: 'Ваша семья' }),
          ),
          h(
            'ul',
            { class: 'team-list' },
            ...self.teammates.map((mate) =>
              h(
                'li',
                { class: mate.alive ? '' : 'is-dead' },
                portrait(mate.name, 'sm'),
                h('span', { class: 'mate-name', text: mate.name }),
                h('i', { text: mate.alive ? 'жив' : 'выбыл' }),
              ),
            ),
          ),
        )
      : null,
  );
}

function morningView(view: ClientView): HTMLElement {
  return h(
    'div',
    { class: 'phase-view' },
    h(
      'section',
      { class: 'phase-banner phase-banner--morning' },
      h('span', { class: 'phase-banner-kicker' }, icon('sun', 15), `УТРО ${view.night}`),
      h('h1', { class: 'phase-banner-title', text: view.lastNightDeaths.length > 0 ? 'Есть потери' : 'Все живы' }),
      h('p', {
        class: 'phase-banner-lead',
        text: view.lastNightDeaths.length > 0
          ? 'Ведущий объявит, кто погиб. Пока не спорьте — сначала факты.'
          : 'Этой ночью никто не погиб. Город просыпается в полном составе.',
      }),
    ),
    view.lastNightDeaths.length > 0
      ? h(
          'section',
          { class: 'death-list paper' },
          ...view.lastNightDeaths.map((dead) =>
            h(
              'div',
              { class: 'death-row' },
              portrait(dead.name, 'md'),
              h(
                'div',
                { class: 'death-main' },
                h('b', { text: dead.name }),
                h('span', { text: roleName(dead.role) }),
                h('i', { text: causeLabel(dead.cause) }),
              ),
              stamp('ВСКРЫТО', 'red'),
            ),
          ),
        )
      : h(
          'section',
          { class: 'calm-card paper' },
          icon('sun', 30),
          h('b', { text: 'Никто не погиб' }),
          h('p', { text: 'Ждите ведущего: скоро начнётся обсуждение.' }),
        ),
  );
}

function dayView(view: ClientView): HTMLElement {
  return h(
    'div',
    { class: 'phase-view' },
    h(
      'section',
      { class: 'phase-banner phase-banner--day' },
      h('span', { class: 'phase-banner-kicker' }, icon('sun', 15), `ДЕНЬ ${view.day}`),
      h('h1', { class: 'phase-banner-title', text: 'Обсуждение' }),
      h('p', { class: 'phase-banner-lead', text: 'Говорите, задавайте вопросы и слушайте. Голосование начнётся по команде ведущего.' }),
    ),
    view.timer
      ? h(
          'div',
          { class: 'big-timer paper' },
          h('span', { class: 'big-timer-label', text: 'До голосования' }),
          timerNode(view.timer),
          h('span', { class: 'big-timer-note', text: view.timer.running ? 'Таймер идёт' : 'Пауза' }),
        )
      : h(
          'div',
          { class: 'big-timer big-timer--off paper' },
          h('span', { class: 'big-timer-label', text: 'Таймер' }),
          h('b', { class: 'big-timer-off', text: 'без ограничения' }),
          h('span', { class: 'big-timer-note', text: 'Следите за ведущим' }),
        ),
    h(
      'div',
      { class: 'mini-stats' },
      h(
        'div',
        { class: 'mini-stat' },
        h('b', { text: String(view.players.filter((p) => p.alive).length) }),
        h('span', { text: 'живых' }),
      ),
      h(
        'div',
        { class: 'mini-stat' },
        h('b', { text: String(view.players.filter((p) => !p.alive).length) }),
        h('span', { text: 'выбыло' }),
      ),
    ),
  );
}

function voteView(view: ClientView, app: App): HTMLElement {
  const self = view.self;
  if (!self) return h('div');
  const action = self.action?.kind === 'vote' ? self.action : null;
  const counts = view.vote.result?.counts ?? view.vote.counts;
  const max = Math.max(1, ...Object.values(counts));
  const votedCount = view.vote.voted.length;
  return h(
    'div',
    { class: 'phase-view' },
    h(
      'section',
      { class: 'phase-banner phase-banner--vote' },
      h('span', { class: 'phase-banner-kicker' }, icon('gavel', 15), 'ГОЛОСОВАНИЕ'),
      h('h1', { class: 'phase-banner-title', text: view.vote.closed ? 'Голоса собраны' : 'Один голос' }),
      h('p', {
        class: 'phase-banner-lead',
        text: view.vote.closed
          ? 'Ждите приговора ведущего.'
          : self.blackmailed
            ? 'Ваш голос зашит — вы видите стол, но выбрать не сможете.'
            : 'Выберите, кого город оставит без ужина. При равенстве голосов никто не выбывает.',
      }),
    ),
    view.vote.closed
      ? null
      : h(
          'section',
          { class: 'action-card paper' },
          h(
            'div',
            { class: 'action-head' },
            h('span', { class: 'kicker', text: `Проголосовало ${votedCount} из ${view.vote.total}` }),
            view.timer ? h('span', { class: 'vote-timer' }, icon('clock', 14), timerNode(view.timer)) : null,
          ),
          action
            ? h(
                'div',
                { class: 'target-grid target-grid--player' },
                ...action.targets.map((id) => {
                  const target = view.players.find((p) => p.id === id);
                  if (!target) return null;
                  return h(
                    'button',
                    {
                      class: `target${action.selected === id ? ' is-selected' : ''}`,
                      type: 'button',
                      onclick: () => app.playerVote(id),
                    },
                    portrait(target.name, 'sm'),
                    h('span', { class: 'target-text' }, h('b', { text: target.name })),
                    action.selected === id ? h('span', { class: 'target-mark' }, icon('check', 14)) : null,
                  );
                }),
                h(
                  'button',
                  {
                    class: `target target--abstain${action.selected === 'skip' ? ' is-selected' : ''}`,
                    type: 'button',
                    onclick: () => app.playerVote('skip'),
                  },
                  icon('hand', 19),
                  h('span', { class: 'target-text' }, h('b', { text: 'Воздержаться' })),
                  action.selected === 'skip' ? h('span', { class: 'target-mark' }, icon('check', 14)) : null,
                ),
              )
            : null,
          h(
            'p',
            { class: 'action-hint' },
            icon('info', 15),
            self.blackmailed
              ? 'Вас зашили: у вас нашли компромат, и сегодня вы не голосуете. Пусть город сам разберётся, кто это устроил.'
              : self.votedFor
                ? 'Голос записан. Можно поменять, пока ведущий не закрыл голосование.'
                : 'Голос можно поменять до закрытия.',
          ),
        ),
    h(
      'section',
      { class: 'vote-tally paper' },
      h(
        'header',
        { class: 'tally-head' },
        h('span', { class: 'kicker', text: 'Счёт' }),
        h('span', { class: 'tally-progress', text: `${votedCount} / ${view.vote.total}` }),
      ),
      ...Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .map(([id, count]) => {
          const player = view.players.find((p) => p.id === id);
          if (!player) return null;
          return h(
            'div',
            { class: 'count-row' },
            h('span', { class: 'count-name', text: player.name }),
            h('span', { class: 'count-bar' }, h('i', { style: `width:${Math.round((count / max) * 100)}%` })),
            h('b', { class: 'count-value', text: String(count) }),
          );
        }),
    ),
  );
}

function verdictView(view: ClientView): HTMLElement {
  const result = view.vote.result;
  const target = view.players.find((p) => p.id === result?.lynchedId);
  const saved = result?.savedByLawyer
    ? view.players.find((p) => p.id === result.savedByLawyer)
    : null;
  return h(
    'div',
    { class: 'phase-view' },
    h(
      'section',
      { class: 'phase-banner phase-banner--verdict' },
      h('span', { class: 'phase-banner-kicker' }, icon('gavel', 15), 'ПРИГОВОР'),
      h('h1', {
        class: 'phase-banner-title',
        text: view.verdictApplied
          ? saved
            ? 'Казнь отменена'
            : result?.tie
              ? 'Никого не казнили'
              : target
                ? `${target.name} казнён`
                : 'Никого не казнили'
          : saved
            ? `Адвокат спас: ${saved.name}`
            : result?.tie
              ? 'Голоса разделились'
              : target
                ? `Город решил: ${target.name}`
                : 'Никого не выбрали',
      }),
      h('p', {
        class: 'phase-banner-lead',
        text: view.verdictApplied
          ? view.winner
            ? 'Игра окончена. Ведущий объявит итог.'
            : 'Скоро начнётся следующая ночь.'
          : 'Ведущий проверяет голоса и объявляет приговор.',
      }),
    ),
    result
      ? h(
          'section',
          { class: 'verdict-card paper' },
          h(
            'div',
            { class: 'verdict-counts' },
            ...Object.entries(result.counts)
              .sort((a, b) => b[1] - a[1])
              .map(([id, count]) => {
                const player = view.players.find((p) => p.id === id);
                return h(
                  'div',
                  { class: `verdict-row${id === result.lynchedId ? ' is-target' : ''}` },
                  h('span', { text: player?.name ?? '—' }),
                  h('b', { text: String(count) }),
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
        )
      : null,
    view.verdictApplied && view.winner
      ? h(
          'section',
          { class: `end-mini end-mini--${view.winner}` },
          h('span', { class: 'kicker', text: 'Итог' }),
          h('h2', { text: winnerTitle(view.winner) }),
        )
      : null,
  );
}

function endedView(view: ClientView): HTMLElement {
  const team = view.winner ?? 'city';
  return h(
    'div',
    { class: `phase-view end-view end-view--${team}` },
    h(
      'section',
      { class: 'end-hero paper' },
      h('span', { class: 'kicker', text: 'Партия окончена' }),
      h('h1', { class: 'end-title', text: winnerTitle(team) }),
      stamp(teamLabel(team).toUpperCase(), team === 'city' ? 'green' : team === 'mafia' ? 'red' : 'brass', 'stamp--big'),
      h('p', { class: 'end-lead', text: endLead(team) }),
    ),
    h(
      'section',
      { class: 'end-roles paper' },
      h('span', { class: 'kicker', text: 'Роли вскрыты' }),
      ...view.players.map((player) =>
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
          h('i', { class: player.alive ? 'is-alive' : 'is-dead', text: player.alive ? 'жив' : 'выбыл' }),
        ),
      ),
    ),
    h(
      'p',
      { class: 'end-note' },
      'Ведущий может начать новую партию в этой же комнате. Не закрывайте вкладку.',
    ),
  );
}

function winnerTitle(team: Team): string {
  if (team === 'mafia') return 'Победа мафии';
  if (team === 'maniac') return 'Победа маньяка';
  if (team === 'jester') return 'Победа шута';
  return 'Победа города';
}

function endLead(team: Team): string {
  if (team === 'mafia') return 'Чёрная семья переиграла город. Роли вскрыты — посмотрите, кто кого вёл.';
  if (team === 'maniac') return 'Одиночка дождался своего часа. Город и мафия не договорились.';
  if (team === 'jester') return 'Город казнил шута — а он только этого и ждал. Смех в зале, дело закрыто.';
  return 'Мафия и маньяк устранены. Город выстоял.';
}

function waitingRoom(view: ClientView, self: ClientView['self']): HTMLElement {
  const count = view.players.length;
  return h(
    'section',
    { class: 'waiting-room paper' },
    h('span', { class: 'kicker', text: 'Вы в комнате' }),
    h('div', { class: 'wait-code', text: view.code ?? '—' }),
    h('h1', { class: 'wait-title', text: 'Ведущий ещё не раздал роли' }),
    h('p', { class: 'wait-lead', text: 'Не закрывайте вкладку. Когда стол будет готов, карта роли появится здесь сама.' }),
    h(
      'div',
      { class: 'wait-status' },
      h('span', { class: 'wait-status-item' }, icon('users', 16), `${count} ${pluralRu(count, ['игрок', 'игрока', 'игроков'])} за столом`),
      self ? h('span', { class: 'wait-status-item' }, icon('user', 16), self.name) : null,
    ),
    h('span', { class: 'wait-stamp' }, stamp('ОЖИДАНИЕ', 'brass')),
    h('p', { class: 'wait-note' }, icon('wifi', 15), 'Комната работает, пока ведущий держит свой экран открытым.'),
  );
}

export function SpectatorView({ view }: { view: ClientView }): HTMLElement {
  return h(
    'div',
    { class: 'spectator' },
    h(
      'section',
      { class: 'phase-banner phase-banner--night' },
      h('span', { class: 'phase-banner-kicker' }, icon('eye', 15), 'НАБЛЮДАТЕЛЬ'),
      h('h1', { class: 'phase-banner-title', text: phaseTitle(view) }),
      h('p', { class: 'phase-banner-lead', text: 'Вы подключились после раздачи ролей. Можно смотреть, но не вмешиваться.' }),
    ),
    h(
      'section',
      { class: 'spectator-players paper' },
      h('span', { class: 'kicker', text: 'За столом' }),
      ...view.players.map((player) =>
        h(
          'div',
          { class: `spectator-row${player.alive ? '' : ' is-dead'}` },
          portrait(player.name, 'sm'),
          h('span', { text: player.name }),
          h('i', { text: player.alive ? 'жив' : 'выбыл' }),
        ),
      ),
    ),
    h(
      'p',
      { class: 'player-foot' },
      'Роли живых игроков скрыты. После партии они вскроются.',
    ),
  );
}

function phaseTitle(view: ClientView): string {
  if (view.phase === 'night') return `Ночь ${view.night}`;
  if (view.phase === 'morning') return `Утро ${view.night}`;
  if (view.phase === 'day') return `День ${view.day}`;
  if (view.phase === 'vote') return 'Голосование';
  if (view.phase === 'verdict') return 'Приговор';
  return 'Партия идёт';
}

function namesMap(view: ClientView): Record<string, string> {
  const map: Record<string, string> = {};
  for (const player of view.players) map[player.id] = player.name;
  return map;
}
