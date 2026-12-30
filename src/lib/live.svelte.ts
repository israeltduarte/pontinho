import { match, type Table } from './match.svelte';

/** Placar ao vivo: este aparelho publica a mesa, ou assiste à mesa de outro. */

const ROOM_KEY = 'pontinho:mesa';
const PUBLISH_AFTER = 500;
const RETRY = 5000;
const POLL = 2500;
/** Fim de jogo ou nada novo há um tempo: pergunta menos. */
const POLL_IDLE = 10_000;

interface Room {
  id: string;
  secret: string;
}

const api = (id: string) => `/api/mesa/${id}`;
const random = (length: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(length)), (n) => '0123456789abcdefghijklmnopqrstuv'[n % 32]).join('');

function loadRoom(): Room | null {
  try {
    const room = JSON.parse(localStorage.getItem(ROOM_KEY) ?? 'null') as Room | null;
    return room?.id && room.secret ? room : null;
  } catch {
    return null;
  }
}

function storeRoom(room: Room | null) {
  try {
    if (room) localStorage.setItem(ROOM_KEY, JSON.stringify(room));
    else localStorage.removeItem(ROOM_KEY);
  } catch {
    // Navegação privada: a mesa vale até fechar a página.
  }
}

class Publisher {
  room = $state.raw(loadRoom());
  status = $state<'idle' | 'live' | 'offline'>('idle');
  link = $derived(this.room ? `${location.origin}/?mesa=${this.room.id}` : '');
  #latest = '';
  #sent = '';
  #timer: ReturnType<typeof setTimeout> | undefined;
  #sending = false;

  start() {
    this.room = { id: random(12), secret: random(32) };
    this.#sent = '';
    storeRoom(this.room);
  }

  async stop() {
    const room = this.room;
    if (!room) return;
    clearTimeout(this.#timer);
    this.room = null;
    this.status = 'idle';
    storeRoom(null);
    await fetch(api(room.id), { method: 'DELETE', headers: { authorization: `Bearer ${room.secret}` } }).catch(() => {});
  }

  /** Guarda o estado mais novo e publica em seguida. Várias mudanças juntas viram um envio só. */
  publish(table: Table) {
    this.#latest = JSON.stringify(table);
    this.#schedule(PUBLISH_AFTER);
  }

  #schedule(wait: number) {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.#send(), wait);
  }

  async #send() {
    const room = this.room;
    const body = this.#latest;
    if (!room || this.#sending || body === this.#sent) return;
    this.#sending = true;
    try {
      const res = await fetch(api(room.id), { method: 'PUT', body, headers: { authorization: `Bearer ${room.secret}` } });
      if (!res.ok) throw new Error(String(res.status));
      this.#sent = body;
      if (this.room === room) this.status = 'live';
    } catch {
      if (this.room === room) this.status = 'offline';
    }
    this.#sending = false;
    if (this.room !== room) {
      // Encerrada durante o envio: apaga de novo, para não sobrar cópia no servidor.
      void fetch(api(room.id), { method: 'DELETE', headers: { authorization: `Bearer ${room.secret}` } }).catch(() => {});
      if (this.room) this.#schedule(0);
    } else if (this.#latest !== this.#sent) {
      this.#schedule(this.status === 'live' ? 0 : RETRY);
    }
  }
}

export const publisher = new Publisher();

class Viewer {
  id = new URLSearchParams(location.search).get('mesa');
  status = $state<'loading' | 'live' | 'offline' | 'ended'>('loading');
  #version = '';
  #quiet = 0;

  /** Pergunta por novidades enquanto a página está à vista. Devolve como parar. */
  watch() {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let running = false;
    const tick = async () => {
      if (running || stopped || document.hidden) return;
      running = true;
      clearTimeout(timer);
      await this.#poll();
      running = false;
      if (!stopped && !document.hidden) timer = setTimeout(tick, match.over || this.#quiet > 240 ? POLL_IDLE : POLL);
    };
    document.addEventListener('visibilitychange', tick);
    void tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }

  async #poll() {
    try {
      const res = await fetch(`${api(this.id!)}?v=${this.#version}`);
      if (res.status === 404) {
        this.status = 'ended';
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      this.#quiet += 1;
      if (res.status === 200) {
        const { version, table } = (await res.json()) as { version: number; table: Table };
        match.follow(table);
        this.#version = String(version);
        this.#quiet = 0;
      }
      this.status = 'live';
    } catch {
      this.status = 'offline';
    }
  }
}

export const viewer = new Viewer();
