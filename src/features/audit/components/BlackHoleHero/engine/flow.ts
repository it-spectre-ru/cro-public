import { tau, radius } from "./constants";

export function clamp(n: number) {
  return Math.max(0, Math.min(1, n));
}
function smooth(t: number) {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
}

export function orbit(
  index: number,
  count: number,
  progress: number,
  spin: number,
  calm: number,
  core: number,
) {
  const base = (tau * index) / count + spin - 0.36;
  const distance = progress ** 2.5 * (1 - calm);
  const r = 219 - (219 - core) * distance;
  const angle = base + 0.96 * Math.log(219 / r);
  const yScale = 0.82 + 0.18 * distance;
  const lateral = count === 6 ? 0.82 : 0.91;
  const x = Math.cos(angle) * r * (lateral + (1 - lateral) * distance);
  const y = Math.sin(angle) * r * yScale;
  const stretch = smooth((distance - 0.42) / 0.55);
  const collapse = 1 - smooth((distance - 0.72) / 0.28);
  const tangent = angle - Math.atan2(0.96, 1);
  const rotation =
    tangent +
    Math.atan2(
      (yScale - 1) * Math.sin(tangent) * Math.cos(tangent),
      Math.cos(tangent) ** 2 + yScale * Math.sin(tangent) ** 2,
    );
  return {
    x,
    y,
    angle,
    rotation,
    stretch,
    lean: 0.055 * Math.sin(base * 3),
    sx: (1 + 0.38 * stretch) * collapse,
    sy: (1 - 0.85 * stretch) * collapse,
    opacity: 0.95 * collapse * (calm + (1 - calm) * smooth(progress / 0.046)),
    danger: smooth((distance - 0.23) / 0.52),
  };
}

export function createFlow(root: HTMLElement) {
  const pool = Array.from(root.querySelectorAll<HTMLElement>(":scope > div"), (node) => ({
    node,
    face: node.firstElementChild as HTMLElement,
    alert: node.firstElementChild!.lastElementChild as HTMLElement,
    objection:
      node.lastElementChild === node.firstElementChild
        ? null
        : (node.lastElementChild as HTMLElement),
    flash: 0,
    angle: 0,
    progress: 0,
    turn: 0,
    round: 0,
    burst: false,
  }));
  let count = 0;
  function resize(n: number) {
    if (n === count) return;
    count = n;
    pool.forEach((card, i) => {
      card.progress = (i + 0.52) / count;
      card.burst = false;
      card.flash = 0;
      card.node.style.opacity = "0";
    });
  }
  function burst() {
    for (const card of pool.slice(count, count + 2)) {
      card.progress = 0;
      card.burst = true;
    }
  }
  function update(
    ctx: CanvasRenderingContext2D,
    dt: number,
    speed: number,
    spin: number,
    calm: number,
    core: number,
    scale: number,
    still: boolean,
  ) {
    for (let i = 0; i < pool.length; i++) {
      const c = pool[i];
      if (!still && c.flash > 0) {
        c.flash = Math.max(0, c.flash - dt * 4);
        ctx.save();
        ctx.translate(core * Math.cos(c.angle), core * Math.sin(c.angle));
        ctx.rotate(c.angle);
        ctx.scale(1, 1.8);
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 14);
        glow.addColorStop(0, "#ffffff");
        glow.addColorStop(0.38, "#ffdda0");
        glow.addColorStop(1, "transparent");
        ctx.globalAlpha = c.flash * (1 - calm);
        ctx.fillStyle = glow;
        ctx.fillRect(-14, -14, 28, 28);
        ctx.restore();
      }
      if (i >= count && (!c.burst || still)) {
        c.node.style.opacity = "0";
        continue;
      }
      const slot = c.burst ? ((i - count) * count) / 2 + 0.5 : i;
      c.progress += (dt * speed * (1 - calm)) / (c.burst ? 3.7 : 8);
      if (c.progress >= 1) {
        c.angle = orbit(slot, count, 1, spin, 0, core).angle;
        c.flash = 1;
        c.progress -= 1;
        c.round++;
        if (c.burst) {
          c.burst = false;
          c.node.style.opacity = "0";
          continue;
        }
      }
      const p = still ? (i + 0.52) / count : c.progress;
      const state = orbit(slot, count, p, spin, still ? 1 : calm, core);
      const factor = Math.min(1, scale * (count === 4 ? 1.78 : count === 6 ? 1.32 : 1.15));
      if (!state.stretch) c.turn = Math.round(state.rotation / Math.PI) * Math.PI;
      const turn = (state.rotation - c.turn) * state.stretch + state.lean * (1 - state.stretch);
      c.node.style.transform = `translate3d(${state.x * scale}px,${state.y * scale}px,0) translate(-50%,-50%) rotate(${turn}rad) scale(${state.sx * factor},${state.sy * factor})`;
      c.node.style.opacity = String(state.opacity);
      c.alert.style.opacity = String(state.danger);
      if (c.objection) {
        const objection = !still && (c.round * count + i) % 11 === 3 && p < 0.43;
        if (c.face.hidden !== objection) {
          c.face.hidden = objection;
          c.objection.style.display = objection ? "flex" : "none";
        }
      }
    }
  }
  return { resize, burst, update };
}

export function createDust() {
  const points = Array.from({ length: 220 }, (_, i) => ({
    phase: i / 220,
    angle: i * 2.39996,
    x: 0,
    y: 0,
  }));
  return function dust(
    ctx: CanvasRenderingContext2D,
    n: number,
    time: number,
    dt: number,
    px: number,
    py: number,
    attract: boolean,
  ) {
    for (let i = 0; i < n; i++) {
      const dot = points[i];
      const p = (dot.phase * 17 + time * 0.032) % 1;
      const r = radius + 227 * Math.sqrt(1 - p);
      const a = dot.angle + time * 0.11 + 2 * Math.log(290 / r);
      const x = r * Math.cos(a),
        y = r * Math.sin(a) * 0.82;
      const dx = px - x,
        dy = py - y;
      const pull = attract ? 0.32 * clamp(1 - (dx * dx + dy * dy) / 10000) : 0;
      dot.x += (dx * pull - dot.x) * Math.min(1, dt * 6);
      dot.y += (dy * pull - dot.y) * Math.min(1, dt * 6);
      ctx.globalAlpha = (0.15 + (i % 7) * 0.05) * smooth(p / 0.12);
      ctx.fillStyle = i % 4 ? "#443986" : "#e46a36";
      ctx.beginPath();
      ctx.arc(x + dot.x, y + dot.y, 0.6 + (i % 4) * 0.22, 0, tau);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
}
