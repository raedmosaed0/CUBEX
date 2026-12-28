/** Step-through playback of a move sequence on the 3D cube. */
import { applyAlgorithm, invertMove } from '../core/cube.js';
import { store } from '../store.js';

export class Player {
  constructor(cube, onChange) { this.cube = cube; this.onChange = onChange; this.load('', []); }

  get state() { return applyAlgorithm(this.base, this.moves.slice(0, this.index)); }

  load(base, moves) {
    this.token = (this.token || 0) + 1;
    this.base = base; this.moves = moves; this.index = 0;
    this.playing = false; this.busy = false;
  }

  /** Jump straight to move n (also used to restart). */
  seek(n) {
    this.token++;
    this.playing = false; this.busy = false;
    this.index = Math.max(0, Math.min(this.moves.length, n));
    this.cube.setState(this.state);
    this.onChange();
  }

  async step(direction) {
    if (this.busy) return false;
    const at = direction > 0 ? this.index : this.index - 1;
    const move = this.moves[at];
    if (!move) return false;
    const token = this.token;
    this.busy = true;
    this.active = at;
    this.onChange();
    const done = await this.cube.animateMove(direction > 0 ? move : invertMove(move), store.settings.turnMs);
    if (token !== this.token) return false;
    this.busy = false;
    if (done) this.index += direction;
    this.onChange();
    return done;
  }

  next() { this.pause(); return this.step(1); }
  prev() { this.pause(); return this.step(-1); }
  pause() { if (this.playing) { this.playing = false; this.onChange(); } }

  async play() {
    if (this.playing || !this.moves.length) return;
    if (this.index >= this.moves.length) this.seek(0);
    this.playing = true;
    this.onChange();
    const token = this.token;
    while (this.playing && token === this.token && this.index < this.moves.length) {
      if (this.busy) await new Promise((r) => setTimeout(r, 40));
      else if (!(await this.step(1))) break;
      else await new Promise((r) => setTimeout(r, store.settings.turnMs * 0.2));
    }
    if (token === this.token) { this.playing = false; this.onChange(); }
  }

  toggle() { if (this.playing) this.pause(); else this.play(); }
}
