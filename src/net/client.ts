import { joinRoom, type MessageAction, type Room } from 'trystero';
import type { ClientView, PeerMessage } from '../game/types';
import { APP_ID, roomKeyForCode } from './host';

export type ClientEvents = {
  onState: (state: ClientView) => void;
  onClose: () => void;
  onError: (message: string) => void;
  onKicked: () => void;
  onStream: (stream: MediaStream, peerId: string) => void;
  onStreamEnd: (peerId: string) => void;
};

export type Welcome = { viewerId: string; spectator: boolean; state: ClientView };

export class ClientNet {
  private room: Room | null = null;
  private action: MessageAction<PeerMessage> | null = null;
  private hostPeerId: string | null = null;
  private welcomed = false;
  private closedByUser = false;
  private helloTimers: number[] = [];
  private pending: {
    resolve: (welcome: Welcome) => void;
    reject: (error: Error) => void;
  } | null = null;

  constructor(
    public code: string,
    public name: string,
    public resumeId: string | null,
    private events: ClientEvents,
  ) {}

  async connect(): Promise<Welcome> {
    this.destroy(false);
    this.closedByUser = false;
    const room = joinRoom(
      {
        appId: APP_ID,
        relayConfig: { warnOnRelayFailure: false, redundancy: 5 },
      },
      roomKeyForCode(this.code),
    );
    this.room = room;

    const action = room.makeAction<PeerMessage>('m');
    this.action = action;
    action.onMessage((data, context) => this.handleData(data, context.peerId));

    room.onPeerJoin(() => {
      if (!this.welcomed) this.sendHello();
    });

    room.onPeerLeave((context) => {
      this.events.onStreamEnd(context.peerId);
      if (context.peerId !== this.hostPeerId) return;
      this.hostPeerId = null;
      if (this.welcomed) {
        this.welcomed = false;
        this.events.onClose();
      }
    });

    room.onPeerStream((stream, context) => {
      this.events.onStream(stream, context.peerId);
    });

    room.onError(() => {
      if (this.closedByUser || this.welcomed) return;
      if (this.pending) {
        this.fail(new Error('Сеть комнаты не отвечает. Проверьте интернет.'));
      }
    });

    const welcomePromise = new Promise<Welcome>((resolve, reject) => {
      this.pending = { resolve, reject };
      window.setTimeout(() => {
        if (!this.welcomed && this.pending) {
          this.fail(
            new Error(
              'Комната не найдена. Проверьте код: возможно, ведущий закрыл комнату или ввёл другой код.',
            ),
          );
        }
      }, 18000);
    });

    try {
      await Promise.race([
        room.ready,
        new Promise<never>((_, reject) => {
          window.setTimeout(
            () => reject(new Error('Сеть не отвечает. Проверьте интернет и попробуйте ещё раз.')),
            15000,
          );
        }),
      ]);
      await room.getSelf();
    } catch (error) {
      this.fail(
        error instanceof Error ? error : new Error('Не удалось подключиться к сети комнаты.'),
      );
      return welcomePromise;
    }

    this.sendHello();
    this.helloTimers.push(
      window.setTimeout(() => this.sendHello(), 4000),
      window.setTimeout(() => this.sendHello(), 9000),
      window.setTimeout(() => this.sendHello(), 14000),
    );

    return welcomePromise;
  }

  private sendHello(): void {
    if (!this.action || this.closedByUser || this.welcomed) return;
    void this.action
      .send({ type: 'hello', name: this.name, playerId: this.resumeId })
      .catch(() => {
        /* relays are still connecting */
      });
  }

  private handleData(data: PeerMessage, peerId: string): void {
    if (!data || typeof data !== 'object') return;
    if (data.type === 'welcome') {
      if (this.welcomed) return;
      this.welcomed = true;
      this.hostPeerId = peerId;
      this.clearHelloTimers();
      const welcome: Welcome = {
        viewerId: data.playerId,
        spectator: data.spectator,
        state: data.state,
      };
      this.pending?.resolve(welcome);
      this.pending = null;
      return;
    }
    if (data.type === 'state') {
      if (peerId !== this.hostPeerId) return;
      this.events.onState(data.state);
      return;
    }
    if (data.type === 'error') {
      if (this.pending) this.fail(new Error(data.message));
      else this.events.onError(data.message);
      return;
    }
    if (data.type === 'kicked') {
      this.closedByUser = true;
      this.events.onKicked();
      this.destroy(false);
    }
  }

  private fail(error: Error): void {
    if (this.pending) {
      this.pending.reject(error);
      this.pending = null;
    }
    this.clearHelloTimers();
    void this.room?.leave();
    this.room = null;
  }

  private clearHelloTimers(): void {
    for (const timer of this.helloTimers) window.clearTimeout(timer);
    this.helloTimers = [];
  }

  send(message: PeerMessage): void {
    if (!this.action || !this.hostPeerId) return;
    void this.action.send(message, { target: this.hostPeerId }).catch(() => {
      /* ignore */
    });
  }

  async addMicStream(stream: MediaStream): Promise<void> {
    if (!this.room || !this.welcomed) throw new Error('Комната ещё не готова к голосу.');
    await this.room.addStream(stream);
  }

  removeMicStream(stream: MediaStream): void {
    if (!this.room) return;
    try {
      this.room.removeStream(stream);
    } catch {
      /* ignore */
    }
  }

  destroy(notify = true): void {
    this.closedByUser = !notify;
    this.clearHelloTimers();
    if (this.pending) {
      this.pending.reject(new Error('Соединение прервано.'));
      this.pending = null;
    }
    if (this.room) {
      const room = this.room;
      this.room = null;
      void room.leave();
    }
    this.action = null;
    this.hostPeerId = null;
    this.welcomed = false;
  }
}
