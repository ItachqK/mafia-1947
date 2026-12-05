import { joinRoom, type MessageAction, type Room } from 'trystero';
import type { ClientView, PeerMessage } from '../game/types';

export const APP_ID = 'mafia-1947-v1';

export function roomKeyForCode(code: string): string {
  return `mafia-1947-${code}`;
}

type PeerMapping = {
  viewerId: string;
  spectator: boolean;
};

export type HostEvents = {
  onHello: (
    name: string,
    requestedId: string | null,
  ) => { viewerId: string; spectator: boolean; state: ClientView } | null;
  onAction: (viewerId: string, targetId: string, action: 'target' | 'vote') => void;
  onDrop: (viewerId: string) => void;
  onVoice: (viewerId: string, on: boolean) => void;
  onStream: (stream: MediaStream, peerId: string) => void;
  onStreamEnd: (peerId: string) => void;
  onStatus: (status: 'connecting' | 'online' | 'reconnecting' | 'error', detail?: string) => void;
  resend: (viewerId: string, spectator: boolean) => ClientView | null;
};

export class HostNet {
  private room: Room | null = null;
  private action: MessageAction<PeerMessage> | null = null;
  private peers = new Map<string, PeerMapping>();
  private ready = false;
  private destroyed = false;

  constructor(private events: HostEvents) {}

  async start(code: string): Promise<void> {
    this.events.onStatus('connecting');
    const room = joinRoom(
      {
        appId: APP_ID,
        relayConfig: { warnOnRelayFailure: false, redundancy: 5 },
      },
      roomKeyForCode(code),
    );
    this.room = room;

    const action = room.makeAction<PeerMessage>('m');
    this.action = action;
    action.onMessage((data, context) => this.handleData(data, context.peerId));

    room.onPeerLeave((context) => {
      this.events.onStreamEnd(context.peerId);
      const mapping = this.peers.get(context.peerId);
      this.peers.delete(context.peerId);
      if (!mapping) return;
      const stillConnected = [...this.peers.values()].some(
        (entry) => entry.viewerId === mapping.viewerId,
      );
      if (!stillConnected) this.events.onDrop(mapping.viewerId);
    });

    room.onPeerStream((stream, context) => {
      this.events.onStream(stream, context.peerId);
    });

    room.onError(() => {
      if (this.destroyed) return;
      if (this.ready) {
        // Individual relay failures are normal on a public network.
        return;
      }
      this.events.onStatus('error', 'Не удалось подключиться к сети комнаты. Проверьте интернет.');
    });

    try {
      await Promise.race([
        room.ready,
        new Promise<never>((_, reject) => {
          window.setTimeout(
            () => reject(new Error('Сеть комнаты не отвечает. Проверьте интернет и попробуйте ещё раз.')),
            20000,
          );
        }),
      ]);
      await room.getSelf();
    } catch (error) {
      this.destroyed = true;
      void room.leave();
      this.room = null;
      throw error instanceof Error
        ? error
        : new Error('Не удалось открыть комнату. Проверьте интернет.');
    }

    if (this.destroyed) return;
    this.ready = true;
    this.events.onStatus('online');
  }

  private handleData(data: PeerMessage, peerId: string): void {
    if (!data || typeof data !== 'object') return;
    if (data.type === 'hello') {
      if (this.peers.has(peerId)) {
        // The client may have missed the first welcome: resend the current view.
        const mapping = this.peers.get(peerId);
        if (!mapping) return;
        const state = this.events.resend(mapping.viewerId, mapping.spectator);
        if (state) {
          this.sendRaw(peerId, {
            type: 'welcome',
            playerId: mapping.viewerId,
            spectator: mapping.spectator,
            state,
          });
        }
        return;
      }
      const result = this.events.onHello(data.name, data.playerId ?? null);
      if (!result) {
        this.sendRaw(peerId, { type: 'error', message: 'Комната не принимает новых игроков.' });
        return;
      }
      for (const [oldPeerId, mapping] of this.peers.entries()) {
        if (mapping.viewerId === result.viewerId && oldPeerId !== peerId) {
          this.peers.delete(oldPeerId);
        }
      }
      this.peers.set(peerId, { viewerId: result.viewerId, spectator: result.spectator });
      this.sendRaw(peerId, {
        type: 'welcome',
        playerId: result.viewerId,
        spectator: result.spectator,
        state: result.state,
      });
      return;
    }
    if (data.type === 'action') {
      const mapping = this.peers.get(peerId);
      if (!mapping || mapping.spectator) return;
      this.events.onAction(mapping.viewerId, data.targetId, data.action);
      return;
    }
    if (data.type === 'voice') {
      const mapping = this.peers.get(peerId);
      if (!mapping || mapping.spectator) return;
      this.events.onVoice(mapping.viewerId, data.on);
    }
  }

  async addMicStream(stream: MediaStream): Promise<void> {
    if (!this.room || !this.ready) throw new Error('Комната ещё не готова к голосу.');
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

  private sendRaw(peerId: string, message: PeerMessage): void {
    if (!this.action) return;
    void this.action.send(message, { target: peerId }).catch(() => {
      /* peer left mid-send */
    });
  }

  viewerIds(): string[] {
    return [...new Set([...this.peers.values()].map((mapping) => mapping.viewerId))];
  }

  sendTo(viewerId: string, message: PeerMessage): void {
    for (const [peerId, mapping] of this.peers.entries()) {
      if (mapping.viewerId === viewerId) this.sendRaw(peerId, message);
    }
  }

  broadcast(build: (viewerId: string) => ClientView | null): void {
    for (const [peerId, mapping] of this.peers.entries()) {
      const state = build(mapping.viewerId);
      if (state) this.sendRaw(peerId, { type: 'state', state });
    }
  }

  kick(viewerId: string): void {
    for (const [peerId, mapping] of this.peers.entries()) {
      if (mapping.viewerId === viewerId) {
        this.sendRaw(peerId, { type: 'kicked' });
        this.peers.delete(peerId);
      }
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.ready = false;
    this.peers.clear();
    if (this.room) {
      const room = this.room;
      this.room = null;
      void room.leave();
    }
    this.action = null;
  }
}
