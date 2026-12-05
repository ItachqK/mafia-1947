import type { App } from '../app';
import type { CheckRecord, RoleId } from '../game/types';
import { ROLES } from '../game/roles';
import { checkText, h, icon } from '../ui/dom';
import { roleArt } from '../ui/roleArt';
import { speakRole, speechAvailable, stopRoleVoice } from '../ui/voice';

export function brand(mark = true): HTMLElement {
  return h(
    'div',
    { class: 'brand' },
    mark ? h('span', { class: 'brand-mark', text: 'М' }) : null,
    h(
      'span',
      { class: 'brand-text' },
      h('b', { class: 'brand-name', text: 'МАФИЯ' }),
      h('span', { class: 'brand-sub', text: 'архив 1947' }),
    ),
  );
}

export function soundButton(app: App): HTMLElement {
  return h(
    'button',
    {
      class: 'icon-btn',
      type: 'button',
      title: app.soundOn ? 'Выключить звук' : 'Включить звук',
      'aria-label': app.soundOn ? 'Выключить звук' : 'Включить звук',
      'aria-pressed': app.soundOn ? 'true' : 'false',
      onclick: () => app.toggleSound(),
    },
    icon(app.soundOn ? 'volume-2' : 'volume-x', 18),
    h('span', { class: 'icon-btn-label', text: app.soundOn ? 'Звук вкл.' : 'Звук выкл.' }),
  );
}

export function rulesButton(app: App): HTMLElement {
  return h(
    'button',
    {
      class: 'icon-btn',
      type: 'button',
      title: 'Правила игры',
      'aria-label': 'Открыть правила',
      onclick: () => app.openRules(),
    },
    icon('book-open', 18),
    h('span', { class: 'icon-btn-label', text: 'Правила' }),
  );
}

export function topbar(
  app: App,
  opts: { code?: string | null; onLeave?: () => void; leaveLabel?: string } = {},
): HTMLElement {
  return h(
    'header',
    { class: 'topbar' },
    brand(),
    h(
      'div',
      { class: 'topbar-meta' },
      opts.code ? h('span', { class: 'room-chip' }, icon('fingerprint', 14), opts.code) : null,
    ),
    h(
      'nav',
      { class: 'topbar-actions', 'aria-label': 'Управление' },
      rulesButton(app),
      soundButton(app),
      opts.onLeave
        ? h(
            'button',
            {
              class: 'icon-btn icon-btn--danger',
              type: 'button',
              title: opts.leaveLabel ?? 'Выйти',
              'aria-label': opts.leaveLabel ?? 'Выйти',
              onclick: opts.onLeave,
            },
            icon('log-out', 18),
            h('span', { class: 'icon-btn-label', text: opts.leaveLabel ?? 'Выйти' }),
          )
        : null,
    ),
  );
}

export function rulesOverlay(app: App): HTMLElement {
  const roleRows = (Object.keys(ROLES) as RoleId[]).map((id) => {
    const role = ROLES[id];
    return h(
      'div',
      { class: 'rule-role' },
      h('span', { class: `rule-role-icon rule-role-icon--${role.team}` }, icon(role.icon, 20)),
      h(
        'div',
        { class: 'rule-role-body' },
        h(
          'div',
          { class: 'rule-role-head' },
          h('b', { text: role.name }),
          h('span', { class: `team-tag team-tag--${role.team}`, text: role.teamLabel }),
        ),
        h('p', { text: role.description }),
      ),
    );
  });

  return h(
    'div',
    {
      class: 'overlay overlay--sheet',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': 'Правила игры',
      onclick: (event: Event) => {
        if (event.target === event.currentTarget) app.closeRules();
      },
    },
    h(
      'article',
      { class: 'sheet paper' },
      h(
        'header',
        { class: 'sheet-head' },
        h(
          'div',
          null,
          h('span', { class: 'kicker', text: 'Памятка ведущего и стола' }),
          h('h2', { class: 'sheet-title', text: 'Как играть в мафию' }),
        ),
        h(
          'button',
          {
            class: 'icon-btn icon-btn--dark',
            type: 'button',
            'aria-label': 'Закрыть правила',
            onclick: () => app.closeRules(),
          },
          icon('x', 20),
        ),
      ),
      h(
        'div',
        { class: 'sheet-body' },
        h(
          'section',
          { class: 'rules-section rules-section--lead' },
          h(
            'p',
            null,
            'Это классическая городская мафия за столом. Ведущий не играет: он раздаёт роли, ведёт ночь, объявляет итоги и считает голоса. В онлайн-комнате телефоны заменяют карты: каждый видит только свою роль.',
          ),
        ),
        h(
          'section',
          { class: 'rules-section' },
          h('h3', { text: 'Кто побеждает' }),
          h(
            'div',
            { class: 'win-lines' },
            h(
              'div',
              { class: 'win-line win-line--city' },
              h('b', { text: 'Город' }),
              h('span', { text: 'Убить всю мафию и маньяка. Живые мирные должны остаться в большинстве.' }),
            ),
            h(
              'div',
              { class: 'win-line win-line--mafia' },
              h('b', { text: 'Мафия' }),
              h('span', { text: 'Сделать так, чтобы живых мафиози стало не меньше, чем всех остальных.' }),
            ),
            h(
              'div',
              { class: 'win-line win-line--maniac' },
              h('b', { text: 'Маньяк' }),
              h('span', { text: 'Остаться один против одного. Он ни с кем не в команде.' }),
            ),
            h(
              'div',
              { class: 'win-line win-line--jester' },
              h('b', { text: 'Шут' }),
              h('span', { text: 'Добиться, чтобы город казнил его днём. Смерть ночью — поражение.' }),
            ),
          ),
        ),
        h(
          'section',
          { class: 'rules-section' },
          h('h3', { text: 'Ночь: порядок ходов' }),
          h(
            'ol',
            { class: 'night-list' },
            h('li', null, h('b', { text: 'Путана' }), ' блокирует одного игрока. Его ход не сработает.'),
            h('li', null, h('b', { text: 'Телохранитель' }), ' охраняет игрока и погибает вместо него, если на того напали.'),
            h('li', null, h('b', { text: 'Мафия' }), ' стреляет. Жертву выбирает дон, если он жив; иначе старший мафиози.'),
            h('li', null, h('b', { text: 'Дон' }), ' проверяет, комиссар ли перед ним.'),
            h('li', null, h('b', { text: 'Консильере' }), ' узнаёт точную роль одного игрока.'),
            h('li', null, h('b', { text: 'Шантажист' }), ' зашивает рот: завтра выбранный игрок не проголосует.'),
            h('li', null, h('b', { text: 'Доктор' }), ' лечит одного игрока, включая себя. Одного и того же — не две ночи подряд. Если доктор погиб, обходы ведёт медсестра.'),
            h('li', null, h('b', { text: 'Адвокат' }), ' раз за партию защищает игрока от казни на следующий день.'),
            h('li', null, h('b', { text: 'Комиссар' }), ' проверяет, мафия ли перед ним. Если комиссар погиб, проверки ведёт сержант.'),
            h('li', null, h('b', { text: 'Мститель' }), ' стреляет из пистолета с двумя патронами. Можно промахнуться и убить мирного.'),
            h('li', null, h('b', { text: 'Охотник' }), ' метит жертву: если этой ночью умрёт охотник, умрёт и меченый.'),
            h('li', null, h('b', { text: 'Маньяк' }), ' убивает одного игрока. Доктор может его спасти.'),
          ),
        ),
        h(
          'section',
          { class: 'rules-section' },
          h('h3', { text: 'День' }),
          h(
            'ul',
            { class: 'rule-list' },
            h('li', null, 'Сначала обсуждение. Ведущий включает таймер, но может поставить его на паузу.'),
            h('li', null, 'Потом голосование: один голос у каждого живого. Можно воздержаться.'),
            h('li', null, 'Голос мэра считается за два. Остальные голоса — по одному.'),
            h('li', null, 'Казнят того, у кого больше всех голосов. При равенстве никто не умирает.'),
            h('li', null, 'Если адвокат защитил игрока, казнь отменяется один раз за партию.'),
            h('li', null, 'Погибшие не разговаривают, не подсказывают и не голосуют. Но могут смотреть.'),
            h('li', null, 'Ведущий вскрывает роль погибшего и фиксирует событие в протоколе.'),
          ),
        ),
        h(
          'section',
          { class: 'rules-section' },
          h('h3', { text: 'Роли' }),
          h('div', { class: 'rule-roles' }, ...roleRows),
        ),
        h(
          'section',
          { class: 'rules-section rules-section--note' },
          h('h3', { text: 'Спорные места, о которых лучше договориться заранее' }),
          h(
            'ul',
            { class: 'rule-list' },
            h('li', null, 'Если дон заблокирован путаной, выстрела мафии в эту ночь нет.'),
            h('li', null, 'Если мафия и маньяк стреляют в одного и того же игрока, он умирает один раз.'),
            h('li', null, 'Доктор спасает и от мафии, и от маньяка, и от мстителя.'),
            h('li', null, 'Телохранитель погибает вместо защищённого игрока, если того не спас доктор.'),
            h('li', null, 'Адвокат отменяет казнь один раз за партию и только на следующий день после своего хода.'),
            h('li', null, 'Консильере и шантажист входят в семью: они считаются мафией при подсчёте сил.'),
            h('li', null, 'Для комиссара маньяк выглядит мирным. Консильере же узнаёт настоящую роль каждого.'),
            h('li', null, 'Голос мэра считается за два. Это может создать равенство и отменить казнь.'),
            h('li', null, 'При равенстве голосов город никого не казнит.'),
            h('li', null, 'Если остались двое и среди них маньяк — победа маньяка.'),
            h('li', null, 'Если город казнил шута, партия сразу заканчивается победой шута.'),
          ),
        ),
        h(
          'section',
          { class: 'rules-section rules-section--note' },
          h('h3', { text: 'Онлайн-комната' }),
          h(
            'p',
            null,
            'Ведущий создаёт комнату и отдаёт пятизначный код. Игроки заходят с телефонов, вводят имя и ждут раздачу. Отдельный код ведущего нужен, чтобы вернуться к партии после перезагрузки. Связь идёт напрямую между браузерами: пока экран ведущего открыт, комната жива.',
          ),
        ),
      ),
      h(
        'footer',
        { class: 'sheet-foot' },
        h('span', { text: 'Правила можно менять по договорённости стола. Главное — объявить их до первой ночи.' }),
        h(
          'button',
          { class: 'btn btn--primary', type: 'button', onclick: () => app.closeRules() },
          'Понятно',
        ),
      ),
    ),
  );
}

export function roleCardContent(opts: {
  name: string;
  role: RoleId;
  kicker: string;
  buttonLabel: string;
  note?: string;
  checks?: CheckRecord[];
  teammates?: { id: string; name: string; alive: boolean }[];
  playerNames?: Record<string, string>;
  seat?: number;
  onClose: () => void;
  compact?: boolean;
}): HTMLElement {
  const role = ROLES[opts.role];
  const checks = opts.checks ?? [];
  const teammates = opts.teammates ?? [];
  return h(
    'div',
    { class: `role-card paper role-card--${role.team}${opts.compact ? ' role-card--compact' : ''}` },
    h('span', { class: 'role-corner role-corner--tl', 'aria-hidden': 'true' }),
    h('span', { class: 'role-corner role-corner--tr', 'aria-hidden': 'true' }),
    h('span', { class: 'role-corner role-corner--bl', 'aria-hidden': 'true' }),
    h('span', { class: 'role-corner role-corner--br', 'aria-hidden': 'true' }),
    h(
      'header',
      { class: 'role-card-head' },
      h('span', { text: `ДЕЛО № 1947 / ЛИСТ ${String(opts.seat ?? 1).padStart(2, '0')}` }),
      h('span', { class: 'role-card-classified', text: 'СЕКРЕТНО' }),
    ),
    h(
      'div',
      { class: 'role-card-body' },
      h(
        'div',
        { class: 'role-card-main' },
        h('span', { class: 'kicker', text: opts.kicker }),
        h('h2', { class: 'role-card-name', text: role.name }),
        h(
          'p',
          { class: 'role-card-team' },
          h('span', { class: `team-tag team-tag--${role.team}`, text: role.teamLabel }),
          h('span', { class: 'role-card-tagline', text: role.tagline }),
        ),
        !opts.compact ? h('div', { class: 'role-card-art', html: roleArt(opts.role) }) : null,
        h('p', { class: 'role-card-desc', text: role.description }),
        teammates.length > 0
          ? h(
              'div',
              { class: 'role-card-block' },
              h('span', { class: 'role-card-label', text: 'Ваша семья' }),
              h(
                'ul',
                { class: 'role-card-teammates' },
                ...teammates.map((mate) =>
                  h(
                    'li',
                    { class: mate.alive ? '' : 'is-dead' },
                    icon('venetian-mask', 14),
                    h('span', { class: 'mate-name', text: mate.name }),
                    h('i', { text: mate.alive ? 'жив' : 'выбыл' }),
                  ),
                ),
              ),
            )
          : null,
        checks.length > 0
          ? h(
              'div',
              { class: 'role-card-block' },
              h('span', { class: 'role-card-label', text: 'Ваши проверки' }),
              h(
                'ul',
                { class: 'role-card-checks' },
                ...checks.slice(-8).map((check) =>
                  h(
                    'li',
                    { class: `check check--${check.result}` },
                    h('span', { class: 'check-night', text: `Ночь ${check.night}` }),
                    h('span', { class: 'check-target', text: opts.playerNames?.[check.targetId] ?? 'игрок' }),
                    h('b', { class: 'check-result', text: checkText(check) }),
                  ),
                ),
              ),
            )
          : null,
      ),
    ),
    h(
      'footer',
      { class: 'role-card-foot' },
      h(
        'div',
        { class: 'role-card-foot-side' },
        opts.note ? h('p', { class: 'role-card-note', text: opts.note }) : null,
        speechAvailable()
          ? h(
              'div',
              { class: 'role-card-voice' },
              h(
                'button',
                {
                  class: 'role-voice-btn',
                  type: 'button',
                  title: 'Озвучить роль',
                  onclick: () => speakRole(opts.role, true),
                },
                icon('volume-2', 15),
                'Озвучить',
              ),
              h(
                'button',
                {
                  class: 'role-voice-btn',
                  type: 'button',
                  title: 'Остановить озвучку',
                  onclick: () => stopRoleVoice(),
                },
                icon('volume-x', 15),
                'Стоп',
              ),
            )
          : null,
      ),
      h(
        'button',
        { class: 'btn btn--primary', type: 'button', onclick: opts.onClose, 'data-focus': 'role-close' },
        opts.buttonLabel,
      ),
    ),
  );
}
