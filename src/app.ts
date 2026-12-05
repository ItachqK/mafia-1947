import QRCode from 'qrcode';
import type { ClientView, GameState, PlayerKind, Setup, Team, VoteTarget } from './game/types';
import {
  addLog,
  addPlayer,
  adminSetAlive,
  advanceDeal,
  advanceNight as engineAdvanceNight,
  alivePlayers,
  allVotesIn,
  applyPreset,
  applyVerdict as engineApplyVerdict,
  assignRoles,
  beginNextNight,
  castVote,
  clientView,
  closeVote as engineCloseVote,
  createState,
  currentActor,
  dealPlayer,
  finishGame,
  fullLogText,
  normalizeName,
  pauseTimer,
  presetFor,
  removePlayer,
  resetForLobby,
  resetTimer,
  resumeTimer,
  setPick,
  setupTotal,
  startDay as engineStartDay,
  startNight,
  startVote as engineStartVote,
  targetsForCurrentStep,
  uniqueName,
  validateSetup,
} from './game/engine';
import { isMafiaRole } from './game/roles';
import { ClientNet } from './net/client';
import { HostNet } from './net/host';
import { setSoundEnabled, soundEnabled, playSound } from './ui/audio';
import { speakRole, stopRoleVoice } from './ui/voice';
import {
  confirmDialog,
  copyText,
  downloadText,
  h,
  promptDialog,
  tickTimers,
  toast,
} from './ui/dom';
import { roleCardContent, rulesOverlay } from './views/common';
import { landingView } from './views/landing';
import { lobbyView } from './views/lobby';
import { playerView } from './views/player';
import { createRoomOverlay } from './views/createRoom';
import { hostTableView, playerTableView } from './views/table';

const LOCAL_KEY = 'mafia.local.v1';
const HOST_KEY = 'mafia.host.v1';
const SESSION_KEY = 'mafia.session.v1';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

type AppMode = 'host' | 'local' | 'client' | null;
type Status = 'idle' | 'connecting' | 'online' | 'reconnecting' | 'error';
type Tab = 'game' | 'players' | 'log';

type SavedSession = { code: string; name: string; playerId: string };
type SavedHostSummary = { code: string; phase: string; players: number; hasPin: boolean };

export class App {
  private root: HTMLElement;
  mode: AppMode = null;
  state: GameState | null = null;
  view: ClientView | null = null;
  playerId: string | null = null;
  spectator = false;
  status: Status = 'idle';
  busy = false;
  uiError = '';
  joinOpen = false;
  joinCode = '';
  joinName = '';
  createOpen = false;
  createCode = '';
  createPin = '';
  createError = '';
  setupSearch = '';
  hostPin: string | null = null;
  hostPinHash: string | null = null;
  micOn = false;
  micBusy = false;
  speakingIds = new Set<string>();
  tab: Tab = 'game';
  rolesHidden = false;
  soundOn = soundEnabled();
  rulesOpen = false;
  roleModalOpen = false;
  roleIntroOpen = false;
  playerModalId: string | null = null;
  revealPlayerId: string | null = null;
  revealAdvance = false;
  qrDataUrl: string | null = null;
  savedPlayer: SavedSession | null = null;
  savedHost: SavedHostSummary | null = null;

  private hostNet: HostNet | null = null;
  private clientNet: ClientNet | null = null;
  private micStream: MediaStream | null = null;
  private micAttachedNet: object | null = null;
  private remoteAudio = new Map<string, HTMLAudioElement>();
  private pendingJoin: { code: string; name: string; resumeId: string | null } | null = null;
  private retryTimer: number | null = null;
  private retryCount = 0;
  private advanceTimer: number | null = null;
  private voteCloseTimer: number | null = null;
  private botKeys = new Set<string>();
  private botTimeouts = new Set<number>();
  private timerHandledKey = '';
  private lastScreenKey = '';
  private roleIntroKey = '';
  private leaving = false;
  private lastPhaseForSound = '';

  constructor() {
    const root = document.getElementById('app');
    if (!root) throw new Error('Не найден #app');
    this.root = root;
    this.savedPlayer = readSession();
    this.savedHost = readHostSummary();
    const queryRoom = readRoomFromUrl();
    if (queryRoom) {
      this.joinOpen = true;
      this.joinCode = queryRoom;
    }
    if (!queryRoom && this.savedPlayer) this.joinName = this.savedPlayer.name;

    const local = readLocalState();
    if (local) {
      this.mode = 'local';
      this.state = local;
      window.setTimeout(
        () => toast(
          local.phase === 'lobby' ? 'Стол восстановлен.' : 'Незаконченная партия восстановлена.',
          'info',
        ),
        500,
      );
    }
  }

  mount(): void {
    this.render();
    window.setInterval(() => this.tick(), 250);
    window.addEventListener('pagehide', () => {
      if (this.mode === 'local' && this.state) this.saveLocal();
      if (this.mode === 'host' && this.state) this.saveHost();
    });
    document.addEventListener(
      'click',
      () => {
        for (const audio of this.remoteAudio.values()) {
          void audio.play().catch(() => {
            /* still blocked */
          });
        }
      },
      true,
    );
    window.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (this.rulesOpen) this.closeRules();
      else if (this.roleModalOpen) this.closeRoleModal();
      else if (this.roleIntroOpen) this.closeRoleIntro();
      else if (this.playerModalId) this.closePlayer();
    });
    if (this.joinOpen && this.joinCode.length === 5) {
      window.setTimeout(() => {
        this.root.querySelector<HTMLInputElement>('[data-focus="join-name"]')?.focus();
      }, 80);
    }
  }

  // ---------------------------------------------------------------- rendering

  render(): void {
    const active = document.activeElement as HTMLInputElement | null;
    const focusKey = active?.dataset?.focus ?? null;
    const selectionStart = active?.selectionStart ?? null;
    const screenKey = this.screenKey();
    const scrollY = window.scrollY;

    let content: HTMLElement;
    if (this.mode === 'client') {
      content = this.view && this.view.phase !== 'lobby' ? playerTableView(this) : playerView(this);
    } else if (this.mode && this.state) {
      content =
        this.state.phase === 'lobby' ? lobbyView(this) : hostTableView(this);
    } else {
      content = landingView(this);
    }
    this.root.replaceChildren(content);

    if (this.revealPlayerId && this.state) {
      const overlay = this.revealOverlay();
      if (overlay) this.root.append(overlay);
    }
    if (this.rulesOpen) this.root.append(rulesOverlay(this));
    if (this.createOpen) this.root.append(createRoomOverlay(this));

    tickTimers(this.root);
    this.updateTitle();

    if (this.roleIntroOpen || this.roleModalOpen || this.revealPlayerId) {
      window.setTimeout(() => {
        this.root.querySelector<HTMLElement>('[data-focus="role-close"]')?.focus();
      }, 40);
    }

    if (screenKey !== this.lastScreenKey) {
      this.lastScreenKey = screenKey;
      window.scrollTo(0, 0);
    } else {
      window.scrollTo(0, scrollY);
      if (focusKey) {
        const target = this.root.querySelector<HTMLInputElement>(`[data-focus="${focusKey}"]`);
        if (target) {
          target.focus();
          if (selectionStart !== null && typeof target.setSelectionRange === 'function') {
            try {
              target.setSelectionRange(selectionStart, selectionStart);
            } catch {
              /* ignore */
            }
          }
        }
      }
    }
    this.afterRenderSound();
  }

  private screenKey(): string {
    if (this.mode === 'client') {
      return `client:${this.view?.phase ?? 'none'}:${this.view?.night ?? 0}:${this.view?.day ?? 0}`;
    }
    if (this.mode && this.state) {
      return `${this.mode}:${this.state.phase}:${this.state.night}:${this.state.day}`;
    }
    return 'landing';
  }

  private updateTitle(): void {
    const base = 'Мафия 1947';
    if (this.mode === 'client') {
      document.title = this.view?.code ? `${base} · комната ${this.view.code}` : base;
    } else if (this.state?.code) {
      document.title = `${base} · ${this.state.code}`;
    } else {
      document.title = `${base} — городская игра с ведущим`;
    }
  }

  private afterRenderSound(): void {
    if (!this.state) return;
    const key = `${this.state.phase}:${this.state.night}:${this.state.day}:${this.state.winner ?? ''}`;
    if (key !== this.lastPhaseForSound) {
      this.lastPhaseForSound = key;
      if (this.state.phase === 'ended' && this.state.winner) {
        window.setTimeout(() => playSound('win'), 250);
      }
    }
  }

  private tick(): void {
    tickTimers(document);
    if (!this.state) return;
    const timer = this.state.timer;
    if (!timer?.running) return;
    if (Date.now() < timer.endsAt) return;
    const key = `${timer.kind}:${this.state.phase}:${this.state.night}:${this.state.day}`;
    if (this.timerHandledKey === key) return;
    this.timerHandledKey = key;
    if (this.state.phase === 'day') this.startVote();
    else if (this.state.phase === 'vote') this.closeVote();
  }

  // ------------------------------------------------------------------ landing

  toggleJoin(): void {
    this.joinOpen = !this.joinOpen;
    this.uiError = '';
    this.render();
    if (this.joinOpen) {
      window.setTimeout(() => {
        const input = this.root.querySelector<HTMLInputElement>('[data-focus="join-code"]');
        input?.focus();
      }, 30);
    }
  }

  submitJoin(rawCode: string, rawName: string): void {
    if (this.busy) return;
    const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 5) {
      this.uiError = 'Код комнаты состоит из пяти символов. Проверьте, что вы не перепутали буквы.';
      this.joinOpen = true;
      this.render();
      return;
    }
    const name = normalizeName(rawName) || 'Игрок';
    this.joinCode = code;
    this.joinName = name;
    const resumeId =
      this.savedPlayer &&
      this.savedPlayer.code === code &&
      this.savedPlayer.name.toLowerCase() === name.toLowerCase()
        ? this.savedPlayer.playerId
        : null;
    void this.joinRoom(code, name, resumeId);
  }

  async joinRoom(code: string, name: string, resumeId: string | null): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.leaving = false;
    this.mode = 'client';
    this.status = 'connecting';
    this.uiError = '';
    this.view = null;
    this.playerId = null;
    this.spectator = false;
    this.joinOpen = false;
    this.roleIntroKey = '';
    this.roleIntroOpen = false;
    this.roleModalOpen = false;
    this.pendingJoin = { code, name, resumeId };
    this.render();
    await this.connectClient(true);
  }

  resumePlayer(): void {
    if (!this.savedPlayer) return;
    void this.joinRoom(this.savedPlayer.code, this.savedPlayer.name, this.savedPlayer.playerId);
  }

  async createRoom(): Promise<void> {
    if (this.busy) return;
    this.createOpen = true;
    this.createCode = makeCode();
    this.createPin = makePin();
    this.createError = '';
    this.joinOpen = false;
    this.uiError = '';
    this.render();
    window.setTimeout(() => {
      this.root.querySelector<HTMLInputElement>('[data-focus="create-code"]')?.focus();
    }, 60);
  }

  closeCreateRoom(): void {
    this.createOpen = false;
    this.createError = '';
    this.render();
  }

  regenerateCreateCode(): void {
    this.createCode = makeCode();
    this.createError = '';
    this.render();
    window.setTimeout(() => {
      this.root.querySelector<HTMLInputElement>('[data-focus="create-code"]')?.focus();
    }, 40);
  }

  regenerateCreatePin(): void {
    this.createPin = makePin();
    this.createError = '';
    this.render();
    window.setTimeout(() => {
      this.root.querySelector<HTMLInputElement>('[data-focus="create-pin"]')?.focus();
    }, 40);
  }

  async copyHostPin(): Promise<void> {
    if (!this.hostPin) return;
    const ok = await copyText(this.hostPin);
    toast(ok ? 'Код ведущего скопирован.' : 'Не удалось скопировать код.', ok ? 'success' : 'error');
  }

  async createRoomWith(code: string, pin: string): Promise<void> {
    const normalizedCode = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const normalizedPin = pin.trim().replace(/\D/g, '');
    if (normalizedCode.length !== 5) {
      this.createError = 'Код комнаты — ровно пять символов: латинские буквы и цифры.';
      this.render();
      return;
    }
    if (normalizedPin.length < 4 || normalizedPin.length > 6) {
      this.createError = 'Код ведущего — от 4 до 6 цифр.';
      this.render();
      return;
    }
    this.createOpen = false;
    this.busy = true;
    this.uiError = '';
    this.joinOpen = false;
    this.savedHost = null;
    this.qrDataUrl = null;
    this.hostPin = normalizedPin;
    this.hostPinHash = await hashPin(normalizedPin);
    const state = createState('online', normalizedCode);
    state.hostName = 'Ведущий';
    await this.connectHost(state, normalizedCode, false);
  }

  startLocal(): void {
    this.leaving = false;
    this.mode = 'local';
    this.state = createState('local', null);
    this.status = 'idle';
    this.uiError = '';
    this.tab = 'game';
    this.qrDataUrl = null;
    this.updateUrl(null);
    this.saveLocal();
    this.render();
  }

  async resumeHost(): Promise<void> {
    if (this.busy) return;
    const record = readHostState();
    if (!record) {
      toast('Сохранённая партия не найдена.', 'error');
      this.savedHost = null;
      this.render();
      return;
    }
    if (record.pinHash) {
      const entered = await promptDialog({
        title: 'Код ведущего',
        label: 'Введите код, который вы задали при создании комнаты',
        confirmLabel: 'Открыть комнату',
        placeholder: '••••',
        maxLength: 6,
        type: 'password',
        inputmode: 'numeric',
        hint: 'Код нужен, чтобы вернуться к партии после перезагрузки.',
      });
      if (!entered) return;
      const hash = await hashPin(entered);
      if (hash !== record.pinHash) {
        toast('Неверный код ведущего. Попробуйте ещё раз.', 'error');
        return;
      }
      this.hostPin = entered;
      this.hostPinHash = record.pinHash;
    } else {
      this.hostPin = null;
      this.hostPinHash = null;
    }
    const saved = record.state;
    this.busy = true;
    this.uiError = '';
    saved.players.forEach((p) => {
      p.connected = false;
    });
    this.mode = 'host';
    this.state = saved;
    this.status = 'connecting';
    this.render();
    await this.connectHost(saved, saved.code ?? makeCode(), true);
  }

  private async connectHost(state: GameState, initialCode: string, resume: boolean): Promise<void> {
    this.leaving = false;
    this.mode = 'host';
    this.state = state;
    this.status = 'connecting';
    this.busy = true;
    this.qrDataUrl = null;
    this.render();

    const net = new HostNet({
      onHello: (name, requestedId) => this.handleHello(name, requestedId),
      onAction: (viewerId, targetId, action) => this.handleRemoteAction(viewerId, targetId, action),
      onDrop: (viewerId) => this.handleDrop(viewerId),
      onVoice: (viewerId, on) => this.handleRemoteVoice(viewerId, on),
      onStream: (stream, peerId) => this.handleRemoteStream(stream, peerId),
      onStreamEnd: (peerId) => this.handleRemoteStreamEnd(peerId),
      onStatus: (status, detail) => {
        this.status = status;
        if (detail) toast(detail, 'error');
        if (this.mode === 'host') this.render();
      },
      resend: (viewerId, spectator) =>
        this.state ? clientView(this.state, spectator ? null : viewerId) : null,
    });
    this.hostNet = net;

    let code = initialCode;
    let attempt = 0;
    for (;;) {
      try {
        await net.start(code);
        break;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Не удалось открыть комнату.';
        if (message === 'code-taken' && attempt < 6) {
          attempt += 1;
          code = makeCode();
          state.code = code;
          continue;
        }
        net.destroy();
        this.hostNet = null;
        this.busy = false;
        this.status = 'error';
        this.uiError = message;
        this.mode = null;
        this.state = null;
        this.hostPin = null;
        this.hostPinHash = null;
        if (!resume) clearStored(HOST_KEY);
        this.render();
        toast(message, 'error');
        return;
      }
    }

    this.status = 'online';
    this.busy = false;
    this.uiError = '';
    this.state.code = code;
    this.saveHost();
    this.updateUrl(code);
    this.render();
    void this.generateQr(code);
    this.afterMutation();
    if (resume) toast('Комната снова открыта. Игроки переподключатся сами.', 'success');
  }

  private async generateQr(code: string): Promise<void> {
    try {
      const url = this.inviteLink();
      const data = await QRCode.toDataURL(url, {
        margin: 1,
        width: 480,
        color: { dark: '#241b12', light: '#e9dfc9' },
      });
      if (this.state?.code === code && this.mode === 'host') {
        this.qrDataUrl = data;
        this.render();
      }
    } catch {
      /* QR is a convenience, not a requirement */
    }
  }

  inviteLink(): string {
    const code = this.state?.code ?? '';
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    return `${url.toString()}?room=${code}`;
  }

  async copyInvite(): Promise<void> {
    const ok = await copyText(this.inviteLink());
    toast(
      ok ? 'Ссылка скопирована. Отправьте её игрокам.' : 'Не удалось скопировать ссылку. Код виден на экране.',
      ok ? 'success' : 'error',
    );
  }

  // ------------------------------------------------------------------- lobby

  addGuest(rawName: string): void {
    if (!this.state || this.state.phase !== 'lobby') return;
    const name = normalizeName(rawName);
    if (!name) {
      toast('Введите имя игрока.', 'error');
      return;
    }
    if (this.state.players.length >= 15) {
      toast('За столом уже 15 человек — это максимум.', 'error');
      return;
    }
    const kind: PlayerKind = this.state.mode === 'local' ? 'local' : 'guest';
    const before = this.state.players.length;
    const player = addPlayer(this.state, name, kind);
    if (!player) return;
    this.tuneSetup(before);
    this.afterMutation();
  }

  addBot(): void {
    if (!this.state || this.state.phase !== 'lobby') return;
    if (this.state.players.length >= 15) {
      toast('За столом уже 15 человек — это максимум.', 'error');
      return;
    }
    const existing = new Set(this.state.players.map((p) => p.name.toLowerCase()));
    const name =
      BOT_NAMES.find((candidate) => !existing.has(candidate.toLowerCase())) ??
      uniqueName(this.state, 'Бот');
    const before = this.state.players.length;
    addPlayer(this.state, name, 'bot');
    this.tuneSetup(before);
    this.afterMutation();
  }

  removePlayer(playerId: string): void {
    if (!this.state) return;
    if (this.state.phase !== 'lobby') {
      toast('Убрать игрока можно только до раздачи ролей.', 'error');
      return;
    }
    const player = this.state.players.find((p) => p.id === playerId);
    const before = this.state.players.length;
    removePlayer(this.state, playerId);
    this.hostNet?.kick(playerId);
    this.tuneSetup(before);
    if (this.playerModalId === playerId) this.playerModalId = null;
    if (player) this.afterMutation();
  }

  private tuneSetup(previousCount: number): void {
    if (!this.state) return;
    const standard = JSON.stringify(presetFor(Math.max(5, previousCount)));
    const wasStandard = JSON.stringify(this.state.setup) === standard;
    if (wasStandard || setupTotal(this.state) > this.state.players.length) {
      applyPreset(this.state, Math.max(5, this.state.players.length));
    }
  }

  setPreset(count: number): void {
    if (!this.state) return;
    applyPreset(this.state, count);
    this.afterMutation();
  }

  applyAutoPreset(): void {
    if (!this.state) return;
    applyPreset(this.state, Math.max(5, this.state.players.length));
    this.afterMutation();
  }

  changeMafia(delta: number): void {
    if (!this.state) return;
    const max = Math.min(6, this.state.players.length - 1);
    this.state.setup.mafia = Math.max(1, Math.min(max, this.state.setup.mafia + delta));
    this.afterMutation();
  }

  toggleSetupRole(key: Exclude<keyof Setup, 'mafia'>): void {
    if (!this.state) return;
    this.state.setup[key] = !this.state.setup[key];
    this.afterMutation();
  }

  setDiscussionSeconds(seconds: number): void {
    if (!this.state) return;
    this.state.settings.discussionSeconds = seconds;
    this.afterMutation();
  }

  setVoteSeconds(seconds: number): void {
    if (!this.state) return;
    this.state.settings.voteSeconds = seconds;
    this.afterMutation();
  }

  toggleAutoAdvance(): void {
    if (!this.state) return;
    this.state.settings.autoAdvance = !this.state.settings.autoAdvance;
    this.afterMutation();
  }

  startGame(): void {
    if (!this.state) return;
    const error = validateSetup(this.state);
    if (error) {
      toast(error, 'error');
      return;
    }
    if (this.state.mode === 'online' && this.status !== 'online') {
      toast('Комната ещё не на связи. Подождите пару секунд.', 'error');
      return;
    }
    this.clearBotTimers();
    this.tab = 'game';
    assignRoles(this.state);
    if (this.state.mode === 'local') this.rolesHidden = true;
    this.saveHost();
    this.afterMutation();
    playSound('stamp');
  }

  startFirstNight(): void {
    if (!this.state || this.state.phase !== 'deal') return;
    startNight(this.state);
    if (this.state.mode === 'local') this.rolesHidden = false;
    this.timerHandledKey = '';
    this.afterMutation();
    playSound('click');
  }

  revealDealRole(): void {
    if (!this.state || this.state.phase !== 'deal') return;
    const player = dealPlayer(this.state);
    if (!player?.role) return;
    this.revealPlayerId = player.id;
    this.revealAdvance = true;
    this.render();
    playSound('stamp');
    if (this.soundOn) window.setTimeout(() => speakRole(player.role!, false), 500);
  }

  advanceDeal(): void {
    if (!this.state) return;
    advanceDeal(this.state);
    this.afterMutation();
  }

  hideReveal(): void {
    const advance = this.revealAdvance;
    this.revealPlayerId = null;
    this.revealAdvance = false;
    stopRoleVoice();
    if (advance && this.state?.phase === 'deal') advanceDeal(this.state);
    this.afterMutation();
  }

  private revealOverlay(): HTMLElement | null {
    if (!this.state || !this.revealPlayerId) return null;
    const player = this.state.players.find((p) => p.id === this.revealPlayerId);
    if (!player?.role) return null;
    const checks = this.state.checks.filter((c) => c.actorId === player.id);
    const teammates =
      isMafiaRole(player.role)
        ? this.state.players
            .filter((p) => p.id !== player.id && isMafiaRole(p.role))
            .map((p) => ({ id: p.id, name: p.name, alive: p.alive }))
        : [];
    const names: Record<string, string> = {};
    for (const p of this.state.players) names[p.id] = p.name;
    const seat = this.state.players.findIndex((p) => p.id === player.id) + 1;
    return h(
      'div',
      { class: 'overlay overlay--role' },
      roleCardContent({
        name: player.name,
        role: player.role,
        kicker: this.revealAdvance ? 'Передайте устройство дальше' : 'Карта игрока',
        buttonLabel: this.revealAdvance ? 'Скрыть и передать' : 'Скрыть',
        note: this.revealAdvance
          ? 'После закрытия карта перейдёт к следующему игроку. Если рядом сидят игроки, наденьте наушники или нажмите «Стоп».'
          : 'Покажите экран игроку. После закрытия карта исчезнет.',
        checks,
        teammates,
        playerNames: names,
        seat,
        onClose: () => this.hideReveal(),
      }),
    );
  }

  // ------------------------------------------------------------------- night

  selectTarget(targetId: string): void {
    if (!this.state) return;
    if (!setPick(this.state, targetId)) {
      toast('Эту цель выбрать нельзя.', 'error');
      return;
    }
    this.afterMutation();
    this.scheduleAdvance();
  }

  advanceNight(): void {
    if (!this.state || this.state.phase !== 'night') return;
    this.clearAdvanceTimer();
    engineAdvanceNight(this.state);
    this.afterMutation();
    playSound('click');
  }

  private scheduleAdvance(): void {
    if (!this.state?.settings.autoAdvance) return;
    this.clearAdvanceTimer();
    const step = this.state.nightStep;
    const delay = step === 'sheriff' || step === 'donCheck' ? 3600 : 1100;
    this.advanceTimer = window.setTimeout(() => {
      this.advanceTimer = null;
      if (this.state?.phase === 'night') this.advanceNight();
    }, delay);
  }

  private clearAdvanceTimer(): void {
    if (this.advanceTimer !== null) {
      window.clearTimeout(this.advanceTimer);
      this.advanceTimer = null;
    }
  }

  // --------------------------------------------------------------------- day

  startDay(): void {
    if (!this.state) return;
    engineStartDay(this.state);
    this.timerHandledKey = '';
    this.afterMutation();
  }

  startVote(): void {
    if (!this.state) return;
    engineStartVote(this.state);
    this.timerHandledKey = '';
    this.afterMutation();
  }

  setVote(voterId: string, target: string | null): void {
    if (!this.state) return;
    if (target === null) {
      delete this.state.votes[voterId];
      this.afterMutation();
      return;
    }
    castVote(this.state, voterId, target as VoteTarget);
    this.afterMutation();
    this.maybeAutoCloseVote();
  }

  closeVote(): void {
    if (!this.state) return;
    this.clearVoteCloseTimer();
    engineCloseVote(this.state);
    this.afterMutation();
    playSound('gavel');
  }

  applyVerdict(pardon: boolean): void {
    if (!this.state) return;
    engineApplyVerdict(this.state, pardon);
    this.afterMutation();
    playSound('gavel');
  }

  beginNextNight(): void {
    if (!this.state) return;
    beginNextNight(this.state);
    this.timerHandledKey = '';
    this.afterMutation();
  }

  pauseTimer(): void {
    if (!this.state) return;
    pauseTimer(this.state);
    this.afterMutation();
  }

  resumeTimer(): void {
    if (!this.state) return;
    resumeTimer(this.state);
    this.afterMutation();
  }

  resetTimer(): void {
    if (!this.state) return;
    resetTimer(this.state);
    this.timerHandledKey = '';
    this.afterMutation();
  }

  clearTimer(): void {
    if (!this.state) return;
    this.state.timer = null;
    this.afterMutation();
  }

  // ------------------------------------------------------------------- admin

  setTab(tab: Tab): void {
    this.tab = tab;
    this.render();
  }

  toggleRoles(): void {
    this.rolesHidden = !this.rolesHidden;
    this.render();
  }

  openPlayer(playerId: string): void {
    this.playerModalId = playerId;
    this.render();
  }

  closePlayer(): void {
    this.playerModalId = null;
    this.render();
  }

  adminToggleAlive(playerId: string): void {
    if (!this.state) return;
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player) return;
    adminSetAlive(this.state, playerId, !player.alive);
    this.playerModalId = null;
    this.afterMutation();
  }

  showRoleFor(playerId: string): void {
    if (!this.state) return;
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player?.role) return;
    this.playerModalId = null;
    this.revealPlayerId = playerId;
    this.revealAdvance = false;
    this.render();
  }

  async forceEnd(team: Team): Promise<void> {
    if (!this.state) return;
    const ok = await confirmDialog({
      title: 'Завершить партию досрочно?',
      text: 'Игра остановится, роли вскроются, а в протокол будет записана победа выбранной стороны.',
      confirmLabel: 'Завершить',
      danger: true,
    });
    if (!ok || !this.state) return;
    finishGame(this.state, team);
    this.afterMutation();
    playSound('win');
  }

  async resetGame(): Promise<void> {
    if (!this.state) return;
    if (this.state.phase !== 'lobby' && this.state.phase !== 'ended') {
      const ok = await confirmDialog({
        title: 'Сбросить партию?',
        text: 'Текущая ночь и голосование будут отменены. Игроки вернутся в лобби, роли обнулятся.',
        confirmLabel: 'Сбросить',
        danger: true,
      });
      if (!ok || !this.state) return;
    }
    this.clearBotTimers();
    this.clearAdvanceTimer();
    this.clearVoteCloseTimer();
    resetForLobby(this.state);
    this.playerModalId = null;
    this.revealPlayerId = null;
    this.tab = 'game';
    this.afterMutation();
    toast('Стол снова в лобби. Можно раздавать роли.', 'success');
  }

  downloadLog(): void {
    if (!this.state) return;
    const stamp = new Date();
    const date = `${stamp.getFullYear()}-${String(stamp.getMonth() + 1).padStart(2, '0')}-${String(
      stamp.getDate(),
    ).padStart(2, '0')}`;
    const filename = `mafia-1947-${this.state.code ?? 'local'}-${date}.txt`;
    downloadText(filename, fullLogText(this.state));
    toast('Протокол сохранён на устройство.', 'success');
  }

  // -------------------------------------------------------------------- rules

  openRules(): void {
    this.rulesOpen = true;
    this.render();
  }

  closeRules(): void {
    this.rulesOpen = false;
    this.render();
  }

  toggleSound(): void {
    this.soundOn = !this.soundOn;
    setSoundEnabled(this.soundOn);
    if (!this.soundOn) stopRoleVoice();
    this.render();
  }

  // --------------------------------------------------------------- client UI

  private considerRoleIntro(view: ClientView): void {
    if (view.phase === 'lobby' || view.spectator || !view.self) {
      this.roleIntroKey = '';
      this.roleIntroOpen = false;
      return;
    }
    const key = `${view.code ?? ''}:${view.self.id}:${view.self.role}`;
    if (this.roleIntroKey !== key) {
      this.roleIntroKey = key;
      this.roleIntroOpen = true;
      this.roleModalOpen = false;
      playSound('stamp');
      if (this.soundOn) window.setTimeout(() => speakRole(view.self!.role, false), 550);
    }
  }

  openRoleModal(): void {
    if (!this.view?.self) return;
    this.roleModalOpen = true;
    this.roleIntroOpen = false;
    this.render();
  }

  closeRoleModal(): void {
    this.roleModalOpen = false;
    stopRoleVoice();
    this.render();
  }

  closeRoleIntro(): void {
    this.roleIntroOpen = false;
    stopRoleVoice();
    this.render();
  }

  playerTarget(targetId: string): void {
    const self = this.view?.self;
    if (!self?.action || self.action.kind !== 'night') return;
    self.action.selected = targetId;
    this.render();
    this.clientNet?.send({ type: 'action', action: 'target', targetId });
  }

  playerVote(targetId: string): void {
    const self = this.view?.self;
    if (!self?.action || self.action.kind !== 'vote') return;
    self.action.selected = targetId;
    self.votedFor = targetId;
    this.render();
    this.clientNet?.send({ type: 'action', action: 'vote', targetId });
  }

  micAllowed(): boolean {
    if (this.mode === 'host' && this.state) {
      return this.state.phase !== 'lobby' && this.state.phase !== 'ended';
    }
    if (this.mode === 'client' && this.view?.self) {
      const self = this.view.self;
      if (!self.alive) return false;
      if (this.view.phase === 'day' || this.view.phase === 'vote') return true;
      if (this.view.phase === 'night' && self.action?.kind === 'night') return true;
    }
    return false;
  }

  async toggleMic(): Promise<void> {
    if (this.micBusy) return;
    if (this.mode !== 'host' && this.mode !== 'client') return;
    if (this.micOn) {
      this.setMicEnabled(false);
      this.render();
      return;
    }
    if (!this.micAllowed()) {
      toast(
        this.mode === 'client'
          ? 'Микрофон доступен в свой ночной ход, в обсуждении и на голосовании.'
          : 'Микрофон доступен во время партии.',
        'error',
      );
      return;
    }
    this.micBusy = true;
    this.render();
    try {
      if (!this.micStream) {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Браузер не поддерживает микрофон.');
        }
        this.micStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      }
      await this.attachMicStream();
      this.setMicEnabled(true);
      this.micBusy = false;
      this.render();
    } catch (error) {
      this.micBusy = false;
      if (this.micStream) {
        const stream = this.micStream;
        stream.getTracks().forEach((track) => track.stop());
        const net = this.mode === 'host' ? this.hostNet : this.clientNet;
        net?.removeMicStream(stream);
        this.micStream = null;
        this.micAttachedNet = null;
      }
      this.render();
      const message =
        error instanceof DOMException && error.name === 'NotAllowedError'
          ? 'Браузер не дал доступ к микрофону. Разрешите его в настройках сайта.'
          : error instanceof Error
            ? error.message
            : 'Не удалось включить микрофон.';
      toast(message, 'error');
    }
  }

  private async attachMicStream(): Promise<void> {
    if (!this.micStream) return;
    const net = this.mode === 'host' ? this.hostNet : this.clientNet;
    if (!net) return;
    if (this.micAttachedNet === net) return;
    await net.addMicStream(this.micStream);
    this.micAttachedNet = net;
  }

  private setMicEnabled(on: boolean): void {
    this.micOn = on;
    if (on) {
      this.micStream?.getAudioTracks().forEach((track) => {
        track.enabled = true;
      });
    } else {
      const stream = this.micStream;
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
        const net = this.mode === 'host' ? this.hostNet : this.clientNet;
        net?.removeMicStream(stream);
      }
      this.micStream = null;
      this.micAttachedNet = null;
    }
    if (this.mode === 'client' && this.clientNet) {
      this.clientNet.send({ type: 'voice', on });
    }
  }

  private handleRemoteVoice(viewerId: string, on: boolean): void {
    if (on) this.speakingIds.add(viewerId);
    else this.speakingIds.delete(viewerId);
    if (this.mode === 'host') this.render();
  }

  private handleRemoteStream(stream: MediaStream, peerId: string): void {
    let audio = this.remoteAudio.get(peerId);
    if (!audio) {
      audio = document.createElement('audio');
      audio.autoplay = true;
      audio.setAttribute('playsinline', '');
      audio.className = 'remote-audio';
      document.body.append(audio);
      this.remoteAudio.set(peerId, audio);
    }
    audio.srcObject = stream;
    void audio.play().catch(() => {
      /* autoplay may need a gesture; retried on the next click */
    });
  }

  private handleRemoteStreamEnd(peerId: string): void {
    const audio = this.remoteAudio.get(peerId);
    if (!audio) return;
    audio.pause();
    audio.srcObject = null;
    audio.remove();
    this.remoteAudio.delete(peerId);
  }

  private clearRemoteAudio(): void {
    for (const audio of this.remoteAudio.values()) {
      audio.pause();
      audio.srcObject = null;
      audio.remove();
    }
    this.remoteAudio.clear();
  }

  private stopVoiceChat(): void {
    if (this.micOn) this.setMicEnabled(false);
    this.micStream?.getTracks().forEach((track) => track.stop());
    this.micStream = null;
    this.micOn = false;
    this.micAttachedNet = null;
    this.speakingIds.clear();
    this.clearRemoteAudio();
  }

  private syncMicState(): void {
    if (this.micOn && !this.micAllowed()) this.setMicEnabled(false);
  }

  private onClientState(view: ClientView): void {
    if (view.timer) {
      const skew = Date.now() - view.serverTime;
      view.timer.endsAt += skew;
    }
    this.view = view;
    this.status = 'online';
    this.uiError = '';
    this.spectator = view.spectator;
    this.considerRoleIntro(view);
    this.syncMicState();
    if (view.phase === 'ended' && view.winner) {
      window.setTimeout(() => playSound('win'), 200);
    }
    this.render();
  }

  private onClientClose(): void {
    if (this.mode !== 'client' || this.leaving) return;
    if (this.micOn) this.setMicEnabled(false);
    this.micAttachedNet = null;
    if (this.view?.phase === 'ended') {
      this.status = 'error';
      this.uiError = 'Ведущий закрыл комнату. Партия уже окончена.';
      this.render();
      return;
    }
    this.status = 'reconnecting';
    this.render();
    this.scheduleRetry();
  }

  private onClientKicked(): void {
    this.forceLanding('Ведущий удалил вас из комнаты.');
  }

  private scheduleRetry(): void {
    if (this.mode !== 'client' || this.leaving) return;
    if (this.retryTimer !== null) return;
    this.retryCount += 1;
    if (this.retryCount > 12) {
      this.status = 'error';
      this.uiError = 'Не удалось восстановить связь. Попросите новый код у ведущего.';
      this.render();
      return;
    }
    this.retryTimer = window.setTimeout(() => {
      this.retryTimer = null;
      if (this.mode === 'client' && !this.leaving) void this.connectClient(false);
    }, 2800);
  }

  private async connectClient(initial: boolean): Promise<void> {
    const pending = this.pendingJoin;
    if (!pending) return;
    this.clientNet?.destroy();
    const net = new ClientNet(
      pending.code,
      pending.name,
      initial ? pending.resumeId : this.playerId,
      {
        onState: (view) => this.onClientState(view),
        onClose: () => this.onClientClose(),
        onError: (message) => toast(message, 'error'),
        onKicked: () => this.onClientKicked(),
        onStream: (stream, peerId) => this.handleRemoteStream(stream, peerId),
        onStreamEnd: (peerId) => this.handleRemoteStreamEnd(peerId),
      },
    );
    this.clientNet = net;
    try {
      const welcome = await net.connect();
      if (this.mode !== 'client') {
        net.destroy();
        return;
      }
      this.playerId = welcome.viewerId;
      this.spectator = welcome.spectator;
      this.view = welcome.state;
      this.status = 'online';
      this.busy = false;
      this.retryCount = 0;
      this.uiError = '';
      pending.resumeId = welcome.viewerId;
      if (!welcome.spectator) {
        saveSession({ code: pending.code, name: pending.name, playerId: welcome.viewerId });
        this.savedPlayer = { code: pending.code, name: pending.name, playerId: welcome.viewerId };
      }
      this.considerRoleIntro(welcome.state);
      this.updateUrl(pending.code);
      this.render();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Не удалось подключиться к комнате.';
      if (initial) {
        this.busy = false;
        this.mode = null;
        this.status = 'error';
        this.uiError = message;
        this.joinOpen = true;
        this.pendingJoin = null;
        this.render();
        toast(message, 'error');
      } else {
        this.status = 'reconnecting';
        this.uiError = message;
        this.render();
        this.scheduleRetry();
      }
    }
  }

  // ------------------------------------------------------------------- host IO

  private handleHello(
    name: string,
    requestedId: string | null,
  ): { viewerId: string; spectator: boolean; state: ClientView } | null {
    if (!this.state) return null;
    const started = this.state.phase !== 'lobby';
    let player = requestedId
      ? this.state.players.find((p) => p.id === requestedId && p.kind === 'online')
      : null;
    if (player) {
      player.connected = true;
    } else {
      if (started) {
        return {
          viewerId: `spec-${makeToken()}`,
          spectator: true,
          state: clientView(this.state, null),
        };
      }
      const before = this.state.players.length;
      const created = addPlayer(this.state, name || 'Игрок', 'online');
      if (!created) return null;
      player = created;
      this.tuneSetup(before);
      addLog(this.state, `${player.name} подключился к комнате.`, false, 'system');
    }
    this.afterMutation();
    return {
      viewerId: player.id,
      spectator: false,
      state: clientView(this.state, player.id),
    };
  }

  private handleRemoteAction(
    viewerId: string,
    targetId: string,
    action: 'target' | 'vote',
  ): void {
    if (!this.state) return;
    const player = this.state.players.find((p) => p.id === viewerId);
    if (!player?.alive) {
      this.hostNet?.sendTo(viewerId, { type: 'error', message: 'Вы уже выбыли из игры.' });
      return;
    }
    if (action === 'target') {
      if (this.state.phase !== 'night' || !this.state.nightStep) {
        this.hostNet?.sendTo(viewerId, { type: 'error', message: 'Сейчас не ночь.' });
        return;
      }
      const actor = currentActor(this.state);
      if (actor?.id !== viewerId) {
        this.hostNet?.sendTo(viewerId, { type: 'error', message: 'Сейчас не ваш ход.' });
        return;
      }
      if (!setPick(this.state, targetId)) {
        this.hostNet?.sendTo(viewerId, { type: 'error', message: 'Эту цель выбрать нельзя.' });
        return;
      }
      this.afterMutation();
      this.scheduleAdvance();
      return;
    }
    if (this.state.phase !== 'vote' || this.state.voteClosed) {
      this.hostNet?.sendTo(viewerId, { type: 'error', message: 'Голосование уже закрыто.' });
      return;
    }
    if (!castVote(this.state, viewerId, targetId as VoteTarget)) {
      this.hostNet?.sendTo(viewerId, { type: 'error', message: 'Этот голос нельзя принять.' });
      return;
    }
    this.afterMutation();
    this.maybeAutoCloseVote();
  }

  private handleDrop(viewerId: string): void {
    if (!this.state) return;
    this.speakingIds.delete(viewerId);
    const player = this.state.players.find((p) => p.id === viewerId);
    if (!player) return;
    player.connected = false;
    this.afterMutation();
  }

  // --------------------------------------------------------------- mutations

  private afterMutation(): void {
    if (this.state) {
      if (this.state.phase === 'ended') this.rolesHidden = false;
      if (this.mode === 'local') this.saveLocal();
      if (this.mode === 'host') this.saveHost();
    }
    this.syncMicState();
    this.broadcast();
    this.render();
    this.maybeBots();
    this.maybeAutoCloseVote();
  }

  private broadcast(): void {
    if (!this.hostNet || !this.state) return;
    const state = this.state;
    this.hostNet.broadcast((viewerId) =>
      clientView(state, state.players.some((p) => p.id === viewerId) ? viewerId : null),
    );
  }

  private maybeBots(): void {
    const state = this.state;
    if (!state) return;
    if (state.phase === 'night' && state.nightStep) {
      const actor = currentActor(state);
      const step = state.nightStep;
      if (actor?.kind === 'bot' && !state.picks[step]) {
        const key = `n:${state.night}:${step}:${actor.id}`;
        if (!this.botKeys.has(key)) {
          this.botKeys.add(key);
          const timeout = window.setTimeout(() => {
            this.botTimeouts.delete(timeout);
            if (!this.state || this.state.phase !== 'night' || this.state.nightStep !== step) return;
            const bot = currentActor(this.state);
            if (bot?.kind !== 'bot' || this.state.picks[step]) return;
            const targets = targetsForCurrentStep(this.state);
            if (targets.length === 0) return;
            const target = targets[Math.floor(Math.random() * targets.length)];
            if (setPick(this.state, target.id)) {
              this.afterMutation();
              this.scheduleAdvance();
            }
          }, 900 + Math.random() * 1000);
          this.botTimeouts.add(timeout);
        }
      }
    }
    if (state.phase === 'vote' && !state.voteClosed) {
      for (const bot of state.players.filter((p) => p.alive && p.kind === 'bot')) {
        if (state.votes[bot.id] !== undefined) continue;
        const key = `v:${state.day}:${state.night}:${bot.id}`;
        if (this.botKeys.has(key)) continue;
        this.botKeys.add(key);
        const timeout = window.setTimeout(() => {
          this.botTimeouts.delete(timeout);
          if (!this.state || this.state.phase !== 'vote' || this.state.voteClosed) return;
          const target = this.botVoteTarget(bot.id);
          if (!target) return;
          if (castVote(this.state, bot.id, target)) {
            this.afterMutation();
            this.maybeAutoCloseVote();
          }
        }, 1400 + Math.random() * 2600);
        this.botTimeouts.add(timeout);
      }
    }
  }

  private botVoteTarget(botId: string): VoteTarget | null {
    const state = this.state;
    if (!state) return null;
    const bot = state.players.find((p) => p.id === botId);
    if (!bot?.alive) return null;
    let pool = alivePlayers(state).filter((p) => p.id !== botId);
    if (isMafiaRole(bot.role)) pool = pool.filter((p) => !isMafiaRole(p.role));
    if (pool.length === 0) return 'skip';
    if (bot.role === 'sheriff') {
      const known = state.checks
        .filter((c) => c.actorId === bot.id && c.result === 'mafia')
        .map((c) => pool.find((p) => p.id === c.targetId))
        .filter((p): p is NonNullable<typeof p> => !!p);
      if (known.length > 0) return known[0].id;
    }
    if (Date.now() % 11 === 0) return 'skip';
    return pool[Math.floor(Math.random() * pool.length)].id;
  }

  private maybeAutoCloseVote(): void {
    const state = this.state;
    if (!state || state.phase !== 'vote' || state.voteClosed) return;
    if (!state.settings.autoAdvance || !allVotesIn(state)) return;
    if (this.voteCloseTimer !== null) return;
    this.voteCloseTimer = window.setTimeout(() => {
      this.voteCloseTimer = null;
      if (this.state?.phase === 'vote') this.closeVote();
    }, 1600);
  }

  private clearVoteCloseTimer(): void {
    if (this.voteCloseTimer !== null) {
      window.clearTimeout(this.voteCloseTimer);
      this.voteCloseTimer = null;
    }
  }

  private clearBotTimers(): void {
    for (const timeout of this.botTimeouts) window.clearTimeout(timeout);
    this.botTimeouts.clear();
    this.botKeys.clear();
  }

  // ------------------------------------------------------------- persistence

  private saveLocal(): void {
    if (this.mode !== 'local' || !this.state) return;
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify({ state: this.state, savedAt: Date.now() }));
    } catch {
      /* storage can be full or blocked */
    }
  }

  private saveHost(): void {
    if (!this.state || this.mode !== 'host') return;
    try {
      localStorage.setItem(
        HOST_KEY,
        JSON.stringify({
          state: this.state,
          savedAt: Date.now(),
          pinHash: this.hostPinHash,
        }),
      );
    } catch {
      /* ignore */
    }
  }

  private updateUrl(code: string | null): void {
    const url = new URL(window.location.href);
    url.search = '';
    if (code) url.searchParams.set('room', code);
    window.history.replaceState({}, '', url.toString());
  }

  // -------------------------------------------------------------------- leave

  async leave(): Promise<void> {
    if (this.busy) return;
    const mode = this.mode;
    if (!mode) return;
    let ok = true;
    if (mode === 'host') {
      ok = await confirmDialog({
        title: 'Закрыть комнату?',
        text: 'Игроки потеряют связь с ведущим. Незаконченная партия удалится из архива этого браузера.',
        confirmLabel: 'Закрыть комнату',
        danger: true,
      });
    } else if (mode === 'local') {
      ok = await confirmDialog({
        title: 'Выйти из партии?',
        text: 'Партия на этом устройстве будет удалена. Сыграть заново можно в любой момент.',
        confirmLabel: 'Выйти',
        danger: true,
      });
    } else {
      ok = await confirmDialog({
        title: 'Выйти из комнаты?',
        text: 'Вернуться можно по коду и тому же имени, если ведущий не закрыл комнату. Карта роли больше не будет видна.',
        confirmLabel: 'Выйти',
      });
    }
    if (!ok) return;
    this.leaving = true;

    if (mode === 'host') {
      this.hostNet?.destroy();
      this.hostNet = null;
      clearStored(HOST_KEY);
      this.savedHost = null;
      this.hostPin = null;
      this.hostPinHash = null;
    }
    if (mode === 'local') {
      clearStored(LOCAL_KEY);
    }
    if (mode === 'client') {
      this.clientNet?.destroy();
      this.clientNet = null;
      this.pendingJoin = null;
      if (this.retryTimer !== null) {
        window.clearTimeout(this.retryTimer);
        this.retryTimer = null;
      }
    }

    this.clearBotTimers();
    this.clearAdvanceTimer();
    this.clearVoteCloseTimer();
    stopRoleVoice();
    this.stopVoiceChat();
    this.mode = null;
    this.state = null;
    this.view = null;
    this.playerId = null;
    this.spectator = false;
    this.status = 'idle';
    this.uiError = '';
    this.rolesHidden = false;
    this.playerModalId = null;
    this.revealPlayerId = null;
    this.roleModalOpen = false;
    this.roleIntroOpen = false;
    this.qrDataUrl = null;
    this.tab = 'game';
    this.lastScreenKey = '';
    this.updateUrl(null);
    this.render();
  }

  private forceLanding(message: string): void {
    this.clientNet?.destroy();
    this.clientNet = null;
    this.mode = null;
    this.view = null;
    this.playerId = null;
    this.pendingJoin = null;
    if (this.retryTimer !== null) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    clearStored(SESSION_KEY);
    this.savedPlayer = null;
    this.status = 'error';
    this.uiError = message;
    this.updateUrl(null);
    this.render();
    toast(message, 'error');
  }
}

// --------------------------------------------------------------------- helpers

const BOT_NAMES = [
  'Сизый',
  'Гвоздь',
  'Пепел',
  'Тень',
  'Клещ',
  'Соня',
  'Бармен',
  'Шрам',
  'Тихоня',
  'Ржавый',
  'Свеча',
  'Дым',
];

function makeCode(): string {
  let code = '';
  for (let i = 0; i < 5; i += 1) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

function makePin(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

async function hashPin(pin: string): Promise<string> {
  const value = `mafia-1947:${pin.trim()}`;
  try {
    const bytes = new TextEncoder().encode(value);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  } catch {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i += 1) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return `fallback-${(hash >>> 0).toString(16)}`;
  }
}

function makeToken(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

function readRoomFromUrl(): string | null {
  try {
    const value = new URL(window.location.href).searchParams.get('room');
    if (!value) return null;
    const code = value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    return code.length === 5 ? code : null;
  } catch {
    return null;
  }
}

function clearStored(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

function readLocalState(): GameState | null {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as
      | GameState
      | { state?: GameState; savedAt?: number };
    const value =
      'state' in parsed && parsed.state
        ? parsed.state
        : (parsed as GameState);
    if (!value || value.version !== 1 || value.mode !== 'local') {
      clearStored(LOCAL_KEY);
      return null;
    }
    if ('savedAt' in parsed && typeof parsed.savedAt === 'number') {
      if (Date.now() - parsed.savedAt > 12 * 60 * 60 * 1000) {
        clearStored(LOCAL_KEY);
        return null;
      }
    }
    return value;
  } catch {
    return null;
  }
}

function readHostState(): { state: GameState; pinHash: string | null } | null {
  try {
    const raw = localStorage.getItem(HOST_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as {
      state?: GameState;
      savedAt?: number;
      pinHash?: string | null;
    };
    if (!value?.state || value.state.version !== 1) return null;
    return { state: value.state, pinHash: value.pinHash ?? null };
  } catch {
    return null;
  }
}

function readHostSummary(): SavedHostSummary | null {
  try {
    const raw = localStorage.getItem(HOST_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as {
      state?: GameState;
      savedAt?: number;
      pinHash?: string | null;
    };
    if (!value?.state || !value.savedAt) return null;
    if (Date.now() - value.savedAt > 8 * 60 * 60 * 1000) return null;
    if (value.state.phase === 'ended' || !value.state.code) return null;
    return {
      code: value.state.code,
      phase: hostPhaseLabel(value.state),
      players: value.state.players.length,
      hasPin: !!value.pinHash,
    };
  } catch {
    return null;
  }
}

function hostPhaseLabel(state: GameState): string {
  if (state.phase === 'night') return `ночь ${state.night}`;
  if (state.phase === 'morning') return `утро ${state.night}`;
  if (state.phase === 'day') return `день ${state.day}`;
  if (state.phase === 'vote') return 'голосование';
  if (state.phase === 'verdict') return 'приговор';
  if (state.phase === 'deal') return 'раздача';
  return 'лобби';
}

function readSession(): SavedSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as SavedSession;
    if (!value?.code || !value.playerId || !value.name) return null;
    return value;
  } catch {
    return null;
  }
}

function saveSession(session: SavedSession): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    /* ignore */
  }
}
