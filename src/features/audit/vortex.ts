import { vortex } from "./constants";

function randomDrift() {
  let value = Math.random() * 2 - 1;
  let target = Math.random() * 2 - 1;
  let velocity = 0;
  let remaining = Math.random() * 3;
  return (dt: number) => {
    remaining -= dt;
    if (remaining <= 0) {
      target = Math.random() * 2 - 1;
      remaining = 1.5 + Math.random() * 3;
    }
    velocity += ((target - value) * 4 - velocity * 4) * dt;
    value += velocity * dt;
    return value;
  };
}

function newFlow(progress = 0) {
  return {
    progress,
    spoke: Math.floor(Math.random() * vortex.spokes),
    speed: 0.12 + Math.random() * 0.1,
  };
}

export function createVortex(ctx: CanvasRenderingContext2D) {
  const { spokes, rings, circle, flows } = vortex;
  const drift = Array.from({ length: 10 }, randomDrift);
  const lights = Array.from({ length: flows }, (_, i) => newFlow(i / flows));
  const color = getComputedStyle(ctx.canvas).color;
  const mesh = Array.from({ length: rings + 1 }, () =>
    Array.from({ length: spokes }, () => ({ x: 0, y: 0 })),
  );

  function dot(x: number, y: number, radius: number) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, circle);
    ctx.fill();
  }

  return (dt: number) => {
    const w = ctx.canvas.clientWidth;
    const h = ctx.canvas.clientHeight;
    if (!w || !h) return;
    const [dx, dy, twist, tilt, a, b, c, d, e, f] = drift.map((next) => next(dt));
    const scale = Math.min(1, w / 310);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w * 0.5 + dx * 5 * scale, h * 0.5 + dy * 4 * scale);
    ctx.scale(scale, scale);
    ctx.rotate(-0.28 + tilt * 0.08);
    ctx.save();
    ctx.scale(1, (h / w < 0.6 ? 0.46 : 0.68) + e * 0.035);
    const shade = ctx.createRadialGradient(0, 0, 5, 0, 0, 136);
    shade.addColorStop(0, vortex.core);
    shade.addColorStop(0.09, vortex.core);
    shade.addColorStop(0.32, vortex.halo);
    shade.addColorStop(1, vortex.edge);
    ctx.fillStyle = shade;
    ctx.fillRect(-136, -136, 272, 272);
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = 1.15 / Math.sqrt(scale);
    for (let i = 0; i <= rings; i++) {
      const t = i / rings;
      const r = vortex.radius * Math.pow(10, t);
      const depth = 1 - Math.exp(-(r - vortex.radius) / 58);
      for (let j = 0; j < spokes; j++) {
        const angle = (circle * j) / spokes;
        const u = angle * 2 + t * 5;
        const v = angle * 3 - t * 4;
        const ripple = a * Math.sin(u) + b * Math.cos(u) + c * Math.sin(v) + d * Math.cos(v);
        const theta = angle + (2.65 + twist * 0.65) * (1 - t) ** 2 + f * 0.28 + ripple * 0.065;
        const radius = r * (1 + depth * 0.105 * ripple);
        const x = radius * Math.cos(theta);
        const y = radius * Math.sin(theta);
        const perspective = 1 + y / 950;
        const point = mesh[i][j];
        point.x = x * perspective;
        point.y = (y - depth * 18) * perspective;
      }
    }

    for (let i = 0; i <= rings; i++) {
      const row = mesh[i];
      const strength = Math.min(1, i / 5) * (1 - i / (rings + 2));
      ctx.globalAlpha = 0.06 + strength * 0.5;
      ctx.beginPath();
      for (let j = 0; j < spokes; j++) {
        const p = row[j];
        const q = row[(j + 1) % spokes];
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        if (i) {
          const inner = mesh[i - 1][(j + 1) % spokes];
          ctx.lineTo(inner.x, inner.y);
        }
      }
      ctx.stroke();
      ctx.globalAlpha = strength * 0.85;
      row.forEach(({ x, y }, j) => {
        if ((i + j * 3) % 5 === 0) dot(x, y, 1.35);
      });
    }

    lights.forEach((light, index) => {
      light.progress += dt * light.speed;
      if (light.progress >= 1) {
        lights[index] = newFlow();
        return;
      }
      const position = (1 - light.progress) * rings;
      const i = Math.min(rings - 1, Math.floor(position));
      const start = mesh[i][light.spoke];
      const end = mesh[i + 1][light.spoke];
      const x = start.x + (end.x - start.x) * (position - i);
      const y = start.y + (end.y - start.y) * (position - i);
      const opacity = Math.min(1, position / 4, (rings - position) / 3);
      ctx.globalAlpha = opacity * 0.13;
      dot(x, y, 5);
      ctx.globalAlpha = opacity;
      dot(x, y, 2.1 / Math.sqrt(scale));
    });
    ctx.restore();

    const horizon = vortex.radius;
    const glow = ctx.createRadialGradient(0, 0, horizon, 0, 0, horizon * 2.8);
    glow.addColorStop(0, vortex.core);
    glow.addColorStop(0.35, vortex.halo);
    glow.addColorStop(1, vortex.edge);
    ctx.fillStyle = glow;
    dot(0, 0, horizon * 2.8);
    ctx.fillStyle = vortex.rim;
    dot(-0.45, -0.85, horizon + 1.15);
    ctx.fillStyle = vortex.core;
    dot(0, 0, horizon);
    ctx.restore();
  };
}
