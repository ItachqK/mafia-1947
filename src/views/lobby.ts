import type { App } from '../app';
import type { Setup } from '../game/types';
import {
  presetFor,
  roleCounts,
  setupTotal,
  validateSetup,
} from '../game/engine';
import { ROLES, ROLE_LIST } from '../game/roles';
import { h, icon, kindLabel } from '../ui/dom';
import { rolePhoto } from '../ui/roleArt';
import { topbar } from './common';

const PRESETS = [5, 6, 8, 10, 12, 15];

export function lobbyView(app: App): HTMLElement {
  const state = app.state;
  if (!state) return h('div');
  const counts = roleCounts(state);
  const total = state.players.length;
  const online = state.mode === 'online';
  const error = validateSetup(state);
  const mafiaTeam = counts.mafia + counts.don + counts.consigliere + counts.blackmailer;
  const specials = setupTotal(state) - counts.citizen - mafiaTeam;
  const canStart = !error && total >= 5 && (!online || app.status === 'online');

  return h(
    'div',
    { class: 'shell lobby-screen' },
    topbar(app, {
      code: online ? state.code : null,
      onLeave: () => app.leave(),
      leaveLabel: online ? 'Закрыть' : 'Выйти',
    }),
    h(
      'header',
      { class: 'case-head' },
      h(
        'div',
        { class: 'case-head-main' },
        h('span', {
          class: 'kicker',
          text: online ? `ДЕЛО № ${state.code} · КОМНАТА ОТКРЫТА` : 'ПАРТИЯ НА ОДНОМ УСТРОЙСТВЕ',
        }),
        h('h1', { class: 'case-title', text: online ? 'Стол ещё не накрыт' : 'Соберите стол' }),
        h(
          'p',
          { class: 'case-sub' },
          online
            ? 'Игроки заходят по коду или ссылке. Гости без телефона добавляются вручную — ведущий будет играть за них.'
            : 'Добавьте имена и раздайте карты, передавая устройство по кругу. Ведущий не участвует в голосовании.',
        ),
      ),
      h(
        'div',
        { class: 'case-count' },
        h('b', { text: String(total) }),
        h('span', { text: 'за столом' }),
        h('i', { text: `${state.players.filter((p) => p.alive).length} в игре` }),
      ),
    ),
    h(
      'div',
      { class: `lobby-grid${online ? '' : ' lobby-grid--local'}` },
      online ? invitePanel(app) : localPanel(),
      rosterPanel(app),
      setupPanel(app, counts, mafiaTeam, specials, error, canStart),
    ),
  );
}

function invitePanel(app: App): HTMLElement {
  const state = app.state;
  if (!state) return h('div');
  return h(
    'section',
    { class: 'panel paper invite-panel' },
    h(
      'header',
      { class: 'panel-head' },
      h('h2', { class: 'panel-title' }, icon('door-open', 18), 'Вход в комнату'),
      h('span', { class: 'panel-note', text: 'код из пяти символов' }),
    ),
    h('div', { class: 'room-code', text: state.code ?? '—' }),
    h(
      'p',
      { class: `room-link-status room-link-status--${app.status}` },
      h('i', { class: 'live-dot' }),
      app.status === 'online'
        ? 'комната на связи'
        : app.status === 'connecting'
          ? 'подключаемся к сети'
          : app.status === 'reconnecting'
            ? 'восстанавливаем связь'
            : 'нет связи с сетью',
    ),
    app.hostPin
      ? h(
          'button',
          {
            class: 'host-pin-chip',
            type: 'button',
            title: 'Скопировать код ведущего',
            onclick: () => app.copyHostPin(),
          },
          icon('lock', 13),
          h('span', { text: 'код ведущего' }),
          h('b', { text: app.hostPin }),
          icon('copy', 12),
        )
      : null,
    h(
      'div',
      { class: 'qr-box' },
      app.qrDataUrl
        ? h('img', { src: app.qrDataUrl, alt: `QR-код для входа в комнату ${state.code}`, width: 168, height: 168 })
        : h('span', { class: 'qr-placeholder' }, icon('qr-code', 34), h('i', { text: 'QR готовится' })),
      h(
        'p',
        { class: 'qr-hint' },
        'Наведите камеру телефона — откроется форма входа с уже заполненным кодом.',
      ),
    ),
    h(
      'div',
      { class: 'invite-actions' },
      h(
        'button',
        { class: 'btn btn--primary', type: 'button', onclick: () => app.copyInvite() },
        icon('copy', 17),
        'Скопировать ссылку',
      ),
    ),
    h('p', { class: 'invite-link', text: app.inviteLink() }),
    h(
      'p',
      { class: 'invite-note' },
      icon('wifi', 15),
      'Не закрывайте эту вкладку: комната работает, пока экран ведущего открыт.',
    ),
  );
}

function localPanel(): HTMLElement {
  return h(
    'section',
    { class: 'panel paper invite-panel invite-panel--local' },
    h(
      'header',
      { class: 'panel-head' },
      h('h2', { class: 'panel-title' }, icon('fingerprint', 18), 'Один экран'),
    ),
    h('div', { class: 'local-seal' }, h('span', { text: 'М' })),
    h('p', { class: 'local-lead' }, 'Карты ролей лежат в этом устройстве. При раздаче передайте его по кругу: каждый увидит только свою роль и скроет её.'),
    h(
      'ul',
      { class: 'local-list' },
      h('li', null, icon('check', 15), 'Никакой сети и регистрации'),
      h('li', null, icon('check', 15), 'Ведущий видит все роли'),
      h('li', null, icon('check', 15), 'Голоса вводит ведущий'),
    ),
    h('p', { class: 'invite-note' }, icon('alert-triangle', 15), 'После раздачи не показывайте экран игрокам без необходимости.'),
  );
}

function rosterPanel(app: App): HTMLElement {
  const state = app.state;
  if (!state) return h('div');
  const online = state.mode === 'online';
  return h(
    'section',
    { class: 'panel paper roster-panel' },
    h(
      'header',
      { class: 'panel-head' },
      h('h2', { class: 'panel-title' }, icon('users', 18), 'Стол'),
      h('span', { class: 'panel-count', text: `${state.players.length} / 15` }),
    ),
    state.players.length > 0
      ? h(
          'ul',
          { class: 'roster' },
          ...state.players.map((player, index) =>
            h(
              'li',
              { class: 'roster-row', dataset: { id: player.id } },
              h('span', { class: 'seat', text: String(index + 1).padStart(2, '0') }),
              h(
                'div',
                { class: 'roster-main' },
                h(
                  'div',
                  { class: 'roster-name' },
                  h('b', { text: player.name }),
                  player.kind !== 'local'
                    ? h('span', { class: `kind-tag kind-tag--${player.kind}`, text: kindLabel(player.kind) })
                    : null,
                ),
                h(
                  'span',
                  { class: `roster-status ${player.connected || !online ? 'is-on' : 'is-off'}` },
                  h('i', { class: 'dot' }),
                  online
                    ? player.kind === 'online'
                      ? player.connected
                        ? 'на связи'
                        : 'не в сети'
                      : player.kind === 'bot'
                        ? 'автоигра'
                        : 'ведёт ведущий'
                    : player.kind === 'bot'
                      ? 'автоигра'
                      : 'ждёт раздачи',
                ),
              ),
              h(
                'button',
                {
                  class: 'icon-btn icon-btn--dark icon-btn--small',
                  type: 'button',
                  title: `Убрать ${player.name}`,
                  'aria-label': `Убрать ${player.name}`,
                  onclick: () => app.removePlayer(player.id),
                },
                icon('x', 16),
              ),
            ),
          ),
        )
      : h(
          'div',
          { class: 'empty-state' },
          icon('users', 30),
          h('b', { text: online ? 'Ждём игроков' : 'Стол пустой' }),
          h('p', {
            text: online
              ? 'Игроки заходят по коду. Гость без телефона добавляется ниже.'
              : 'Добавьте имена — минимум пять человек.',
          }),
        ),
    h(
      'form',
      {
        class: 'add-player',
        onsubmit: (event: Event) => {
          event.preventDefault();
          const form = event.currentTarget as HTMLFormElement;
          const input = form.elements.namedItem('playerName') as HTMLInputElement;
          app.addGuest(input.value);
          input.value = '';
          input.focus();
        },
      },
      h('input', {
        class: 'field',
        name: 'playerName',
        placeholder: online ? 'Гость без телефона' : 'Имя игрока',
        'aria-label': online ? 'Имя гостя без телефона' : 'Имя игрока',
        maxlength: 24,
        autocomplete: 'off',
        'data-focus': 'guest-name',
      }),
      h('button', { class: 'btn btn--outline', type: 'submit' }, icon('plus', 17), 'Добавить'),
    ),
    h(
      'div',
      { class: 'roster-tools' },
      h(
        'button',
        { class: 'text-link text-link--small', type: 'button', onclick: () => app.addBot() },
        icon('bot', 16),
        'Добавить бота для тренировки',
      ),
      online
        ? h(
            'span',
            { class: 'roster-hint' },
            icon('info', 14),
            'Игрок сам вводит имя на главной странице.',
          )
        : null,
    ),
  );
}

function setupPanel(
  app: App,
  counts: ReturnType<typeof roleCounts>,
  mafia: number,
  specials: number,
  error: string | null,
  canStart: boolean,
): HTMLElement {
  const state = app.state;
  if (!state) return h('div');
  const n = Math.max(5, state.players.length);
  const autoActive =
    JSON.stringify(state.setup) === JSON.stringify(presetFor(n)) && state.players.length >= 5;

  return h(
    'section',
    { class: 'panel paper setup-panel' },
    h(
      'header',
      { class: 'panel-head' },
      h('h2', { class: 'panel-title' }, icon('sliders-horizontal', 18), 'Расклад'),
      h('span', { class: 'panel-count', text: `${setupTotal(state)} ролей` }),
    ),
    h(
      'div',
      { class: 'preset-row' },
      // The "auto" chip adapts the standard setup to the current table.
      h(
        'button',
        {
          class: `preset preset--auto${autoActive ? ' is-active' : ''}`,
          type: 'button',
          onclick: () => app.applyAutoPreset(),
          title: 'Подогнать стандартный расклад под число игроков',
        },
        icon('rotate-cw', 14),
        'Под стол',
      ),
      ...PRESETS.map((value) =>
        h(
          'button',
          {
            class: 'preset',
            type: 'button',
            onclick: () => app.setPreset(value),
            title: `Стандартный расклад на ${value}`,
          },
          String(value),
        ),
      ),
    ),
    h(
      'div',
      { class: 'setup-block' },
      h(
        'div',
        { class: 'counter-row' },
        h(
          'div',
          { class: 'counter-label' },
          h('b', { text: 'Мафия' }),
          h('span', { text: 'дон, консильере, шантажист' }),
        ),
        h(
          'div',
          { class: 'stepper' },
          h(
            'button',
            {
              class: 'stepper-btn',
              type: 'button',
              'aria-label': 'Убрать мафиози',
              onclick: () => app.changeMafia(-1),
              disabled: state.setup.mafia <= 1,
            },
            icon('minus', 16),
          ),
          h('span', { class: 'stepper-value', text: String(state.setup.mafia) }),
          h(
            'button',
            {
              class: 'stepper-btn',
              type: 'button',
              'aria-label': 'Добавить мафиози',
              onclick: () => app.changeMafia(1),
              disabled: state.setup.mafia >= 6 || state.setup.mafia >= n - 1,
            },
            icon('plus', 16),
          ),
        ),
      ),
      roleCatalog(app, state.setup),
    ),
    h(
      'div',
      { class: 'role-summary' },
      summaryCell(mafia, 'мафия'),
      summaryCell(specials, 'спецроли'),
      summaryCell(counts.citizen, 'мирные'),
    ),
    h(
      'div',
      { class: 'setup-block setup-block--tempo' },
      h('span', { class: 'setup-label' }, icon('clock', 15), 'Темп партии'),
      h(
        'div',
        { class: 'tempo-grid' },
        h(
          'label',
          { class: 'tempo-field' },
          h('span', { text: 'Обсуждение' }),
          h(
            'select',
            {
              class: 'field field--select',
              onchange: (event: Event) => {
                app.setDiscussionSeconds(Number((event.currentTarget as HTMLSelectElement).value));
              },
            },
            ...[120, 180, 300, 600].map((value) =>
              h(
                'option',
                { value: String(value), selected: state.settings.discussionSeconds === value },
                `${value / 60} мин`,
              ),
            ),
            h('option', { value: '0', selected: state.settings.discussionSeconds === 0 }, 'без таймера'),
          ),
        ),
        h(
          'label',
          { class: 'tempo-field' },
          h('span', { text: 'Голосование' }),
          h(
            'select',
            {
              class: 'field field--select',
              onchange: (event: Event) => {
                app.setVoteSeconds(Number((event.currentTarget as HTMLSelectElement).value));
              },
            },
            ...[60, 120, 180].map((value) =>
              h(
                'option',
                { value: String(value), selected: state.settings.voteSeconds === value },
                `${value / 60} мин`,
              ),
            ),
            h('option', { value: '0', selected: state.settings.voteSeconds === 0 }, 'без таймера'),
          ),
        ),
      ),
      h(
        'label',
        { class: 'switch switch--inline' },
        h('input', {
          type: 'checkbox',
          checked: state.settings.autoAdvance,
          onchange: () => app.toggleAutoAdvance(),
        }),
        h('span', { class: 'switch-track', 'aria-hidden': 'true' }),
        h(
          'span',
          { class: 'switch-text' },
          h('b', { text: 'Автоход ночи' }),
          h('i', { text: 'сразу переходить к следующей роли после выбора' }),
        ),
      ),
    ),
    error
      ? h('p', { class: 'setup-warning', role: 'status' }, icon('alert-triangle', 15), error)
      : h(
          'p',
          { class: 'setup-ok', role: 'status' },
          icon('check', 15),
          `${n} игроков · расклад сходится`,
        ),
    h(
      'button',
      {
        class: 'btn btn--red btn--lg setup-start',
        type: 'button',
        disabled: !canStart,
        onclick: () => app.startGame(),
      },
      icon('play', 18),
      state.mode === 'online' ? 'Раздать роли и начать' : 'Начать раздачу',
    ),
    h(
      'p',
      { class: 'setup-fine' },
      state.mode === 'online'
        ? 'Ведущий не играет. Он видит роли и ведёт ночь со своего экрана.'
        : 'Раздача пройдёт на этом устройстве. Передайте его первому игроку.',
    ),
    app.status === 'reconnecting'
      ? h('p', { class: 'setup-warning' }, icon('wifi-off', 15), 'Связь с сервером комнаты восстанавливается…')
      : null,
  );
}

const CATALOG_ROLES = ROLE_LIST.filter((id) => id !== 'citizen' && id !== 'mafia');

function catalogRows(app: App, setup: Setup): HTMLElement[] {
  const query = app.setupSearch.trim().toLowerCase();
  const mafiaSpecials =
    Number(setup.don) + Number(setup.consigliere) + Number(setup.blackmailer);
  const rows: HTMLElement[] = [];
  for (const id of CATALOG_ROLES) {
    const role = ROLES[id];
    const text = `${role.name} ${role.tagline} ${role.description} ${role.teamLabel}`.toLowerCase();
    if (query && !text.includes(query)) continue;
    const key = id as Exclude<keyof Setup, 'mafia'>;
    const checked = Boolean(setup[key]);
    const enabled = role.team === 'mafia' ? checked || mafiaSpecials < setup.mafia : true;
    rows.push(
      h(
        'label',
        { class: `role-row role-row--${role.team}${checked ? ' is-on' : ''}${enabled ? '' : ' is-disabled'}` },
        h('input', {
          type: 'checkbox',
          checked,
          disabled: !enabled,
          onchange: () => app.toggleSetupRole(key),
        }),
        h('span', { class: 'switch-track', 'aria-hidden': 'true' }),
        h('img', { class: 'role-row-face', src: rolePhoto(id), alt: '', loading: 'lazy' }),
        h(
          'span',
          { class: 'switch-text' },
          h('b', { text: role.name }),
          h('i', { text: role.tagline }),
        ),
      ),
    );
  }
  if (rows.length === 0) {
    rows.push(h('p', { class: 'role-catalog-empty', text: 'Такой роли нет. Попробуйте другое слово.' }));
  }
  return rows;
}

function roleCatalog(app: App, setup: Setup): HTMLElement {
  const list = h('div', { class: 'role-catalog-list' });
  const fill = () => {
    list.replaceChildren(...catalogRows(app, setup));
  };
  fill();
  return h(
    'div',
    { class: 'role-catalog' },
    h(
      'div',
      { class: 'role-catalog-search' },
      icon('search', 15),
      h('input', {
        class: 'field field--search',
        type: 'search',
        placeholder: 'Найти роль: доктор, дон, шут…',
        'aria-label': 'Поиск по ролям',
        value: app.setupSearch,
        autocomplete: 'off',
        oninput: (event: Event) => {
          app.setupSearch = (event.currentTarget as HTMLInputElement).value;
          fill();
        },
      }),
    ),
    list,
    h(
      'p',
      { class: 'role-catalog-note' },
      icon('info', 13),
      'Отмечайте роли, которые садятся за стол. Все свободные места займут мирные жители.',
    ),
  );
}

function summaryCell(value: number, label: string): HTMLElement {
  return h(
    'div',
    { class: 'summary-cell' },
    h('b', { text: String(value) }),
    h('span', { text: label }),
  );
}
