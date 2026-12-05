import type { App } from '../app';
import { ROLES } from '../game/roles';
import type { RoleId } from '../game/types';
import { h, icon, pluralRu, stamp } from '../ui/dom';
import { roleArt } from '../ui/roleArt';
import { brand, soundButton, rulesButton } from './common';

export function landingView(app: App): HTMLElement {
  return h(
    'div',
    { class: 'landing' },
    h(
      'header',
      { class: 'landing-head' },
      brand(),
      h(
        'nav',
        { class: 'landing-nav', 'aria-label': 'Главное меню' },
        rulesButton(app),
        soundButton(app),
      ),
    ),
    h(
      'main',
      { class: 'landing-main' },
      h(
        'section',
        { class: 'hero' },
        h(
          'div',
          { class: 'hero-copy' },
          h(
            'div',
            { class: 'case-line' },
            h('span', { class: 'case-no', text: 'ДЕЛО № 1947' }),
            h('span', { class: 'case-state' }, h('i', { class: 'case-dot' }), 'НЕ РАСКРЫТО'),
          ),
          h('h1', { class: 'hero-title', text: 'МАФИЯ' }),
          h('p', { class: 'hero-lead' }, 'Городская игра на 5–15 человек. Ведущий видит все роли. Игроки получают карточку с артом и озвучкой — и начинают врать.'),
          app.uiError ? h('p', { class: 'form-error', role: 'alert', text: app.uiError }) : null,
          h(
            'div',
            { class: 'hero-cta' },
            h(
              'button',
              {
                class: 'btn btn--primary btn--lg',
                type: 'button',
                onclick: () => app.createRoom(),
                disabled: app.busy,
              },
              icon('users', 19),
              app.busy ? 'Открываю комнату…' : 'Создать комнату',
            ),
            h(
              'button',
              {
                class: 'btn btn--outline btn--lg',
                type: 'button',
                onclick: () => app.toggleJoin(),
                'aria-expanded': app.joinOpen ? 'true' : 'false',
              },
              icon('key', 19),
              'Войти по коду',
            ),
          ),
          app.joinOpen
            ? h(
                'form',
                {
                  class: 'join-panel paper',
                  onsubmit: (event: Event) => {
                    event.preventDefault();
                    const form = event.currentTarget as HTMLFormElement;
                    const code = (form.elements.namedItem('code') as HTMLInputElement).value;
                    const name = (form.elements.namedItem('name') as HTMLInputElement).value;
                    app.submitJoin(code, name);
                  },
                },
                h(
                  'div',
                  { class: 'join-fields' },
                  h(
                    'label',
                    { class: 'field-label' },
                    'Код комнаты',
                    h('input', {
                      class: 'field field--code',
                      name: 'code',
                      value: app.joinCode,
                      placeholder: 'A7K2M',
                      maxlength: 5,
                      autocomplete: 'off',
                      spellcheck: 'false',
                      'data-focus': 'join-code',
                      oninput: (event: Event) => {
                        const input = event.currentTarget as HTMLInputElement;
                        input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                        app.joinCode = input.value;
                      },
                    }),
                  ),
                  h(
                    'label',
                    { class: 'field-label' },
                    'Ваше имя',
                    h('input', {
                      class: 'field',
                      name: 'name',
                      value: app.joinName,
                      placeholder: 'Как вас звать за столом',
                      maxlength: 24,
                      autocomplete: 'nickname',
                      'data-focus': 'join-name',
                      oninput: (event: Event) => {
                        app.joinName = (event.currentTarget as HTMLInputElement).value;
                      },
                    }),
                  ),
                  h(
                    'button',
                    {
                      class: 'btn btn--red join-submit',
                      type: 'submit',
                      disabled: app.busy,
                    },
                    icon('arrow-left', 18),
                    app.busy ? 'Подключаюсь…' : 'Войти',
                  ),
                ),
                h('p', { class: 'join-hint', text: 'Код выдаёт ведущий. В нём пять символов.' }),
              )
            : null,
          h(
            'button',
            {
              class: 'text-link',
              type: 'button',
              onclick: () => app.startLocal(),
            },
            icon('fingerprint', 16),
            'Играть на одном устройстве',
          ),
          app.savedPlayer
            ? h(
                'div',
                { class: 'resume-note' },
                h(
                  'div',
                  null,
                  h('b', { text: `Вы были в комнате ${app.savedPlayer.code}` }),
                  h('span', { text: 'Если ведущий ещё открыт, можно вернуться.' }),
                ),
                h(
                  'button',
                  { class: 'btn btn--small btn--outline', type: 'button', onclick: () => app.resumePlayer() },
                  'Вернуться в комнату',
                ),
              )
            : null,
          app.savedHost
            ? h(
                'div',
                { class: 'resume-note' },
                h(
                  'div',
                  null,
                  h('b', { text: `Незаконченная партия ${app.savedHost.code}` }),
                  h('span', {
                    text: `${app.savedHost.players} ${pluralRu(app.savedHost.players, [
                      'игрок',
                      'игрока',
                      'игроков',
                    ])} · ${app.savedHost.phase}`,
                  }),
                ),
                h(
                  'button',
                  { class: 'btn btn--small btn--outline', type: 'button', onclick: () => app.resumeHost() },
                  'Продолжить как ведущий',
                ),
              )
            : null,
          h(
            'p',
            { class: 'hero-fine' },
            'Без регистрации и установки. Онлайн-комната живёт, пока открыт экран ведущего.',
          ),
        ),
        h(
          'div',
          { class: 'hero-stack', 'aria-hidden': 'true' },
          dossierCard('04', 'sheriff', 'Город', 'ПРОВЕРКА', 'hd--back'),
          dossierCard('07', 'maniac', 'Одиночка', 'НЕ УЧТЁН', 'hd--right'),
          dossierCard('01', 'don', 'Мафия', 'СЕКРЕТНО', 'hd--front'),
        ),
      ),
      h(
        'section',
        { class: 'how' },
        h(
          'div',
          { class: 'section-head' },
          h('span', { class: 'kicker', text: 'Порядок действий' }),
          h('h2', { class: 'section-title', text: 'Три шага до приговора' }),
          h(
            'p',
            { class: 'section-lead' },
            'Всё, что нужно ведущему, уже на экране. Всё, что нужно игрокам, — у них в телефоне или на карточке.',
          ),
        ),
        h(
          'ol',
          { class: 'steps' },
          step(
            '01',
            'Соберите стол',
            'Создайте комнату и отдайте код. Игроки заходят с телефонов, гости без телефона добавляются вручную. От 5 до 15 человек.',
          ),
          step(
            '02',
            'Отметьте роли галочками',
            'Большая картотека ролей с поиском: дон, консильере, шантажист, комиссар, сержант, доктор, медсестра, путана, телохранитель, мститель, охотник, адвокат, мэр, маньяк, шут. Свободные места займут мирные.',
          ),
          step(
            '03',
            'Доведите до приговора',
            'Ночь, утро, обсуждение, голосование. Приложение считает голоса, проверяет победу и пишет протокол, который можно скачать.',
          ),
        ),
      ),
      h(
        'section',
        { class: 'roles-preview' },
        h(
          'div',
          { class: 'section-head section-head--row' },
          h(
            'div',
            null,
            h('span', { class: 'kicker', text: 'Картотека' }),
            h('h2', { class: 'section-title', text: 'Семнадцать ролей, один стол' }),
          ),
          h('p', { class: 'section-lead section-lead--narrow' }, 'Ведущий отмечает галочками, кто садится за стол: от консильере и шантажиста до медсестры, мстителя и охотника. Ролей может быть сколько угодно — свободные места займут мирные.'),
        ),
        h(
          'div',
          { class: 'role-table' },
          ...(Object.keys(ROLES) as RoleId[]).map((id) => {
            const role = ROLES[id];
            return h(
              'div',
              { class: 'role-table-row' },
              h('span', { class: `role-table-icon role-table-icon--${role.team}` }, icon(role.icon, 20)),
              h(
                'div',
                { class: 'role-table-main' },
                h(
                  'div',
                  { class: 'role-table-head' },
                  h('b', { text: role.name }),
                  h('span', { class: `team-tag team-tag--${role.team}`, text: role.teamLabel }),
                ),
                h('p', { text: role.description }),
              ),
            );
          }),
        ),
      ),
      h(
        'section',
        { class: 'closing' },
        h(
          'div',
          { class: 'closing-inner' },
          h('span', { class: 'closing-case', text: 'ДЕЛО ПЕРЕДАНО ВЕДУЩЕМУ' }),
          h('h2', { class: 'closing-title', text: 'Стол уже собирается.' }),
          h(
            'p',
            { class: 'closing-lead' },
            'Создайте комнату за минуту до прихода гостей. Роли раздадутся, когда все будут на месте.',
          ),
          h(
            'div',
            { class: 'closing-actions' },
            h(
              'button',
              { class: 'btn btn--paper btn--lg', type: 'button', onclick: () => app.createRoom(), disabled: app.busy },
              icon('users', 19),
              'Создать комнату',
            ),
            h(
              'button',
              { class: 'text-link text-link--on-dark', type: 'button', onclick: () => app.startLocal() },
              'Или на одном устройстве',
              icon('chevron-right', 16),
            ),
          ),
        ),
      ),
    ),
    h(
      'footer',
      { class: 'site-foot' },
      h('span', { text: 'Мафия 1947 · игра за столом, а не за метриками' }),
      h(
        'div',
        { class: 'site-foot-links' },
        h('button', { class: 'text-link text-link--small', type: 'button', onclick: () => app.openRules() }, 'Правила'),
        h(
          'a',
          {
            class: 'text-link text-link--small',
            href: 'https://github.com/ItachqK/mafia-1947',
            target: '_blank',
            rel: 'noreferrer',
          },
          'Исходный код',
        ),
      ),
    ),
  );
}

function step(no: string, title: string, text: string): HTMLElement {
  return h(
    'li',
    { class: 'step' },
    h('span', { class: 'step-no', text: no }),
    h(
      'div',
      { class: 'step-body' },
      h('h3', { text: title }),
      h('p', { text }),
    ),
  );
}

function dossierCard(
  no: string,
  roleId: RoleId,
  team: string,
  mark: string,
  className: string,
): HTMLElement {
  const role = ROLES[roleId];
  return h(
    'article',
    { class: `hero-dossier ${className}` },
    h(
      'div',
      { class: 'hd-top' },
      h('span', { text: 'АРХИВ · 1947' }),
      h('span', { text: `№ ${no}` }),
    ),
    h(
      'div',
      { class: 'hd-photo' },
      h('span', { class: 'hd-lines' }),
      h('span', { class: 'hd-art', html: roleArt(roleId) }),
      h('span', { class: 'hd-stamp' }, stamp(mark)),
    ),
    h(
      'div',
      { class: 'hd-body' },
      h('h3', { text: role.name }),
      h('span', { class: 'hd-team', text: team }),
      h('p', { text: role.tagline }),
    ),
    h(
      'div',
      { class: 'hd-foot' },
      h('span', { text: 'ФОРМА 12-Б' }),
      h('span', { text: 'ПОДПИСЬ ____' }),
    ),
  );
}
