/** Three.js cube. Visuals are always repainted from a facelet string, so they cannot drift. */
import * as THREE from '../../vendor/three.module.js';
import { FACELETS, MOVE_DEFS, SOLVED, applyMove, describeMove } from '../core/cube.js';

const HALF = Math.PI / 2;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function roundedBox(size, radius, segments = 6) {
  const g = new THREE.BoxGeometry(size, size, size, segments, segments, segments);
  const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3();
  const limit = size / 2 - radius;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(...[v.x, v.y, v.z].map((a) => Math.max(-limit, Math.min(limit, a))));
    v.sub(c).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    v.multiplyScalar(radius).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
function stickerShape(size, r) {
  const s = new THREE.Shape(), h = size / 2;
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h);
  return new THREE.ShapeGeometry(s, 8);
}

export class Cube3D {
  constructor(palette) {
    this.state = SOLVED;
    this.settings = { dragTurns: true, highlight: true };
    this.onUserMove = null;
    this.autoRotate = false;
    this.generation = 0;
    this.queue = Promise.resolve();
    this.queued = 0;
    this.view = { theta: 0.62, phi: 1.08, zoom: 1 };

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer = renderer;
    this.canvas = renderer.domElement;
    this.canvas.className = 'cube-canvas';
    this.canvas.setAttribute('aria-label', '3D Rubik’s cube. Drag to rotate, scroll to zoom.');
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x3a2c26, 2.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.3); key.position.set(4, 6, 5); this.camera.add(key);
    key.position.set(-2, 3, 4);
    this.scene.add(this.camera);
    this.#buildShadow();

    this.materials = {};
    for (const c of ['U', 'R', 'F', 'D', 'L', 'B', '.']) this.materials[c] = new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.02 });
    this.materials['.'].color.set('#3a3a3a');
    this.setPalette(palette);

    this.bodyMat = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.62, metalness: 0.05 });
    this.activeMat = new THREE.MeshStandardMaterial({ color: 0x3a1609, emissive: 0xf05a28, emissiveIntensity: 0.55, roughness: 0.45 });
    const body = roundedBox(0.975, 0.11);
    const sticker = stickerShape(0.83, 0.13);
    this.cubies = [];
    this.stickers = [];
    const byPos = new Map();
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (!x && !y && !z) continue;
      const group = new THREE.Group();
      group.position.set(x, y, z);
      group.userData.home = [x, y, z];
      const mesh = new THREE.Mesh(body, this.bodyMat);
      group.add(mesh);
      group.userData.body = mesh;
      this.scene.add(group);
      this.cubies.push(group);
      byPos.set(`${x},${y},${z}`, group);
    }
    FACELETS.forEach(({ pos, normal }, i) => {
      const m = new THREE.Mesh(sticker, this.materials.U);
      const n = new THREE.Vector3(...normal);
      m.position.copy(n).multiplyScalar(0.4895);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      m.userData.index = i;
      byPos.get(pos.join(',')).add(m);
      this.stickers[i] = m;
    });
    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);
    this.#bindPointer();
    this.resizeObserver = new ResizeObserver(() => this.#resize());
    this.setState(SOLVED);
  }

  #buildShadow() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), grad = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    grad.addColorStop(0, 'rgba(240,90,40,.20)'); grad.addColorStop(0.45, 'rgba(240,90,40,.07)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    plane.rotation.x = -HALF; plane.position.y = -2.15;
    this.scene.add(plane);
  }

  setPalette(palette) {
    for (const [k, v] of Object.entries(palette)) this.materials[k].color.set(v);
    this.render();
  }

  mount(container) {
    this.resizeObserver.disconnect();
    container.prepend(this.canvas);
    this.resizeObserver.observe(container);
    this.host = container;
    this.#resize();
  }

  #resize() {
    const w = this.host?.clientWidth, h = this.host?.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.render();
  }

  render() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => { this.frame = 0; this.#draw(); });
  }

  #draw() {
    const { theta, phi, zoom } = this.view;
    const vHalf = (this.camera.fov * Math.PI) / 360;
    const half = Math.min(vHalf, Math.atan(Math.tan(vHalf) * this.camera.aspect));
    const radius = (2.85 / Math.sin(half)) * zoom;
    this.camera.position.set(radius * Math.sin(phi) * Math.sin(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.cos(theta));
    this.camera.lookAt(0, -0.1, 0);
    this.renderer.render(this.scene, this.camera);
  }

  /** Show a state immediately, cancelling any animation in progress. */
  setState(state) {
    this.generation++;
    this.queue = Promise.resolve();
    this.queued = 0;
    this.state = state;
    this.#finishAnimation?.();
    this.#paint();
  }

  #paint() {
    for (const c of this.cubies) {
      this.scene.add(c);
      c.position.set(...c.userData.home);
      c.quaternion.identity();
      c.userData.body.material = this.bodyMat;
    }
    this.pivot.rotation.set(0, 0, 0);
    this.stickers.forEach((s, i) => { s.material = this.materials[this.state[i]] ?? this.materials['.']; });
    this.render();
  }

  #finishAnimation = null;

  /** Queue an animated turn. Resolves false if it was cancelled by setState. */
  animateMove(move, ms = 320) {
    const generation = this.generation;
    this.queued++;
    const run = () => new Promise((resolve) => {
      if (generation !== this.generation) return resolve(false);
      const { axis, layers, quarter } = describeMove(move);
      const moving = this.cubies.filter((c) => layers.includes(c.userData.home[axis]));
      for (const c of moving) {
        this.pivot.add(c);
        if (this.settings.highlight && layers.length === 1) c.userData.body.material = this.activeMat;
      }
      const duration = Math.max(16, (ms * (Math.abs(quarter) === 2 ? 1.4 : 1)) / Math.max(1, this.queued - 1));
      const start = performance.now();
      let raf = 0, timer = 0;
      const end = (completed) => {
        cancelAnimationFrame(raf); clearTimeout(timer);
        this.#finishAnimation = null;
        if (completed) { this.queued--; this.state = applyMove(this.state, move); this.#paint(); }
        resolve(completed);
      };
      this.#finishAnimation = () => end(false);
      const step = (now) => {
        const t = Math.min(1, (now - start) / duration);
        this.pivot.rotation[['x', 'y', 'z'][axis]] = quarter * HALF * ease(Math.max(0, t));
        this.#draw();
        if (t < 1) raf = requestAnimationFrame(step); else end(true);
      };
      raf = requestAnimationFrame(step);
      timer = setTimeout(() => end(true), duration + 400); // background tabs pause rAF
    });
    const result = this.queue.then(run);
    this.queue = result;
    return result;
  }

  resetView() { Object.assign(this.view, { theta: 0.62, phi: 1.08, zoom: 1 }); this.render(); }
  orbit(dTheta, dPhi) {
    this.view.theta += dTheta;
    this.view.phi = Math.max(0.15, Math.min(Math.PI - 0.15, this.view.phi + dPhi));
    this.render();
  }
  zoomBy(f) { this.view.zoom = Math.max(0.65, Math.min(1.8, this.view.zoom * f)); this.render(); }

  setAutoRotate(on) {
    this.autoRotate = on && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    cancelAnimationFrame(this.spin);
    if (!this.autoRotate) return;
    const tick = () => { if (!this.autoRotate) return; if (!this.dragging) this.orbit(0.0022, 0); this.spin = requestAnimationFrame(tick); };
    this.spin = requestAnimationFrame(tick);
  }

  #pick(x, y) {
    const r = this.canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.camera);
    // Hit-test the cube's outer box, so the gaps between stickers are grabbable too.
    const box = new THREE.Box3(new THREE.Vector3(-1.49, -1.49, -1.49), new THREE.Vector3(1.49, 1.49, 1.49));
    const point = ray.ray.intersectBox(box, new THREE.Vector3());
    if (!point) return null;
    const p = point.toArray();
    const axis = p.map(Math.abs).indexOf(Math.max(...p.map(Math.abs)));
    const normal = [0, 0, 0]; normal[axis] = Math.sign(p[axis]);
    const pos = p.map((v, i) => (i === axis ? normal[i] : Math.max(-1, Math.min(1, Math.round(v)))));
    return { pos, normal };
  }

  /** Turn a swipe across a sticker into a face or slice move. */
  #moveFromSwipe({ pos, normal }, dx, dy) {
    const screen = (v) => { const p = new THREE.Vector3(...v).project(this.camera); return new THREE.Vector2(p.x * this.canvas.clientWidth, -p.y * this.canvas.clientHeight); };
    const origin = pos.map((p, i) => p + normal[i] * 0.5);
    const drag = new THREE.Vector2(dx, dy).normalize();
    let best = null, score = -Infinity;
    for (let a = 0; a < 3; a++) {
      if (normal[a]) continue;
      for (const sign of [1, -1]) {
        const t = [0, 0, 0]; t[a] = sign;
        const s = screen(origin.map((o, i) => o + t[i] * 0.5)).sub(screen(origin)).normalize().dot(drag);
        if (s > score) { score = s; best = t; }
      }
    }
    const axisVec = new THREE.Vector3(...normal).cross(new THREE.Vector3(...best)).toArray();
    const axis = axisVec.findIndex((v) => v !== 0);
    const name = ['U', 'D', 'R', 'L', 'F', 'B', 'M', 'E', 'S'].find((m) => MOVE_DEFS[m][0] === axis && MOVE_DEFS[m][1][0] === pos[axis]);
    return Math.sign(axisVec[axis]) === MOVE_DEFS[name][2] ? name : `${name}'`;
  }

  #bindPointer() {
    const el = this.canvas, pointers = new Map();
    let sticker = null, start = null, pinch = 0;
    el.addEventListener('pointerdown', (e) => {
      try { el.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      this.dragging = true;
      start = [e.clientX, e.clientY];
      sticker = pointers.size === 1 && this.onUserMove && this.settings.dragTurns && e.button === 0 ? this.#pick(e.clientX, e.clientY) : null;
      pinch = 0;
    });
    el.addEventListener('pointermove', (e) => {
      const last = pointers.get(e.pointerId);
      if (!last) return;
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) this.zoomBy(pinch / d);
        pinch = d; sticker = null;
        return;
      }
      if (sticker) {
        const dx = e.clientX - start[0], dy = e.clientY - start[1];
        if (Math.hypot(dx, dy) > 16) {
          const move = this.#moveFromSwipe(sticker, dx, dy);
          sticker = null; pointers.clear(); this.dragging = false;
          this.onUserMove(move);
        }
        return;
      }
      this.orbit(-(e.clientX - last[0]) * 0.009, -(e.clientY - last[1]) * 0.009);
    });
    const up = (e) => { pointers.delete(e.pointerId); if (!pointers.size) this.dragging = false; sticker = null; pinch = 0; };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomBy(Math.exp(e.deltaY * 0.001)); }, { passive: false });
    el.addEventListener('dblclick', () => this.resetView());
  }
}
