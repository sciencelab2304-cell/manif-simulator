import type Peer from 'peerjs';
import type { MediaConnection } from 'peerjs';

/** The voice of one other player. */
interface Line { call: MediaConnection; el?: HTMLAudioElement; ok: boolean; dead: boolean; heard: number }

const NEAR = 8, FAR = 60, TEAM = 0.4; // metres; teammates never drop below 40 % (radio)

/**
 * Voice chat: a WebRTC audio call (PeerJS) between every two players. Push-to-talk [B] in a match, or the open mic of
 * the lobby and of the phone's "Micro" button. Voices fade with distance, teammates stay audible like a radio.
 * Networks that block WebRTC (school Wi-Fi) block the voice too: the relay carries the game, not the voice, and the
 * match goes on without it.
 */
export class Voice {
  private lines = new Map<string, Line>();
  private ac = new AudioContext();
  private silence = this.ac.createMediaStreamDestination().stream.getAudioTracks()[0]; // sent until the mic is allowed
  private mic: MediaStreamTrack | null = null;
  /** setting "Chat vocal" */
  on = true;
  /** mic open (lobby, phone button); in a match on a computer, [B] held */
  open = true;
  push = false;
  denied = false;
  private asking = false;
  onChange = () => {};

  /** the browser only lets sound play after a click or a key */
  private wake = () => { this.ac.resume(); for (const l of this.lines.values()) l.el?.play().catch(() => {}); };

  constructor(private peer: Peer) {
    peer.on('call', (c) => { this.lines.get(c.peer)?.call.close(); this.wire(c); c.answer(this.stream()); });
    for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, this.wake);
  }

  private stream() { return new MediaStream([this.mic ?? this.silence]); }

  /** Calls the players we do not hear yet (the smaller id calls), hangs up on those who left. */
  sync(ids: string[]) {
    for (const [id, l] of this.lines) if (!ids.includes(id)) { l.call.close(); this.drop(id); }
    for (const id of ids) if (id > this.peer.id && !this.lines.has(id)) this.wire(this.peer.call(id, this.stream()));
  }

  private wire(c: MediaConnection) {
    const l: Line = { call: c, ok: false, dead: false, heard: 0 };
    this.lines.set(c.peer, l);
    const end = () => { if (l.dead) return; l.dead = true; l.el?.pause(); this.onChange(); };
    c.on('stream', (s) => {
      if (l.el) return;
      l.el = new Audio(); l.el.srcObject = s; l.el.play().catch(() => {});
      // the sound arrives once the two machines really reach each other
      const pc = c.peerConnection, check = () => {
        const st = pc.iceConnectionState;
        if ((st === 'connected' || st === 'completed') && !l.ok) { l.ok = true; this.onChange(); } else if (st === 'failed' || st === 'closed') end();
      };
      pc.addEventListener('iceconnectionstatechange', check); check();
    });
    c.on('close', end); c.on('error', end);
    setTimeout(() => { if (!l.ok) { c.close(); end(); } }, 20000); // never connected: blocked by the network
  }

  private drop(id: string) { this.lines.get(id)?.el?.pause(); this.lines.delete(id); this.onChange(); }

  /** Asks the browser for the microphone (once), and sends it instead of the silence. */
  async askMic() {
    if (this.mic || this.denied || this.asking) return;
    this.asking = true;
    try {
      this.mic = (await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })).getAudioTracks()[0];
      this.mic.enabled = this.talking;
      for (const l of this.lines.values()) for (const s of l.call.peerConnection?.getSenders() ?? []) if (s.track?.kind === 'audio') s.replaceTrack(this.mic);
    } catch { this.denied = true; }
    this.asking = false;
    this.onChange();
  }

  /** Opens or closes the mic (asked for the first time). Returns whether it is open. */
  async toggle() {
    if (this.mic) this.open = !this.open; else { this.open = true; await this.askMic(); }
    if (this.mic) this.mic.enabled = this.talking;
    this.onChange();
    return this.open && !!this.mic;
  }

  /** The mic sends sound only while the player talks. */
  get talking() { return !!this.mic && this.on && (this.open || this.push); }

  /** Players heard, reached and blocked by the network. */
  get state() {
    const all = [...this.lines.values()];
    return { total: all.length, ok: all.filter((l) => l.ok && !l.dead).length, blocked: all.filter((l) => !l.ok && l.dead).length };
  }
  get hasMic() { return !!this.mic; }

  /**
   * Per frame. place(peer) gives the distance to that player and whether he is a teammate (null: no position, full
   * volume). Returns the players who are speaking.
   */
  update(place: (peer: string) => { d: number; team: boolean } | null) {
    if (this.mic) this.mic.enabled = this.talking;
    const speaking: string[] = [];
    for (const [id, l] of this.lines) {
      if (!l.el || l.dead) continue;
      const p = place(id);
      const near = p ? Math.min(1, Math.max(0, 1 - (p.d - NEAR) / (FAR - NEAR))) : 1;
      l.el.volume = this.on ? (p?.team ? Math.max(TEAM, near) : near) : 0;
      const level = l.call.peerConnection?.getReceivers()[0]?.getSynchronizationSources()[0]?.audioLevel ?? 0;
      if (level > 0.02) l.heard = performance.now();
      if (l.el.volume > 0.05 && performance.now() - l.heard < 500) speaking.push(id); // held a little: no flicker between words
    }
    return speaking;
  }

  stop() {
    for (const [id, l] of this.lines) { l.call.close(); this.drop(id); }
    this.mic?.stop();
    for (const t of ['pointerdown', 'keydown']) window.removeEventListener(t, this.wake);
    this.ac.close();
  }
}
