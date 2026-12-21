import { palettes, radius, tau } from "./constants";
import type { BlackHoleHeroProps } from "../../../blackHoleTypes";

type Context = CanvasRenderingContext2D;

function texture(width: number, scale: number, paint: (ctx: Context) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.round(width * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(canvas.width / width, canvas.height / width);
  paint(ctx);
  return canvas;
}

function arc(
  ctx: Context,
  r: number,
  from: number,
  to: number,
  color: string,
  width: number,
  alpha: number,
) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(0, 0, r, from, to);
  ctx.stroke();
}

function glow(ctx: Context, r: number, stops: [number, string][]) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
}

export function createDisk(
  scale: number,
  preset: BlackHoleHeroProps["preset"],
  colors: BlackHoleHeroProps["colors"],
) {
  const palette = palettes[preset ?? "warm"];
  function layers(calm: boolean) {
    const primary = calm
      ? (colors?.calmAccent ?? palette.calm)
      : (colors?.ringPrimary ?? palette.primary);
    const secondary = calm ? "#149da8" : (colors?.ringSecondary ?? palette.secondary);
    const edge = calm ? "#22528e" : palette.edge;
    const hot = calm ? "#e1fff6" : palette.hot;
    const disk = texture(580, scale, (c) => {
      glow(c, 290, [
        [0, "transparent"],
        [0.18, "transparent"],
        [0.24, hot],
        [0.34, primary],
        [0.41, secondary],
        [0.49, edge],
        [0.62, edge + "77"],
        [0.78, secondary],
        [1, "transparent"],
      ]);
      c.globalCompositeOperation = "destination-in";
      glow(c, 290, [
        [0, "white"],
        [0.44, "white"],
        [0.67, "#ffffffa0"],
        [0.83, "#ffffff28"],
        [1, "transparent"],
      ]);
      c.globalCompositeOperation = "source-over";
      for (let i = 0; i < 1000; i++) {
        const r = 70 + ((i * 73.37) % 202);
        const start = i * 2.4 + r * 0.04;
        const alpha = (1 - (r - 70) / 203) ** 0.85;
        const tone = [hot, primary, "white", secondary, edge][i % 5];
        arc(
          c,
          r,
          start,
          start + 0.11 + 1.9 * (0.5 + 0.5 * Math.sin(i * 37)),
          tone,
          i % 9 === 0 ? 2.8 : 0.8,
          0.62 * alpha,
        );
      }
    });
    const lens = texture(400, scale, (c) => {
      glow(c, 200, [
        [0, "transparent"],
        [0.27, "transparent"],
        [0.33, hot],
        [0.36, primary],
        [0.396, secondary],
        [0.47, edge],
        [0.72, primary],
        [1, "transparent"],
      ]);
      c.globalCompositeOperation = "destination-in";
      glow(c, 200, [
        [0, "white"],
        [0.36, "white"],
        [0.43, "#ffffff88"],
        [0.56, "#ffffff22"],
        [1, "transparent"],
      ]);
      c.globalCompositeOperation = "source-over";
      for (const angle of [0, Math.PI]) {
        c.save();
        c.rotate(angle);
        c.scale(1.34, 1);
        for (let i = 0; i < 70; i++) {
          const f = i / 70;
          arc(
            c,
            69 + f * f * 55,
            Math.PI + 0.08 + (i % 6) * 0.09,
            tau - 0.18 - (i % 7) * 0.06,
            [hot, primary, secondary, edge][i % 4],
            i % 3 === 0 ? 1.4 : 0.6,
            0.52 * (1 - f),
          );
        }
        c.restore();
      }
    });
    return { disk, lens, hot, primary };
  }
  const active = layers(false),
    quiet = layers(true);
  function draw(ctx: Context, angle: number, tilt: number, calm: number, light: number) {
    ctx.save();
    ctx.rotate(-0.29 + tilt);
    function paint(layer: typeof active, opacity: number) {
      if (opacity <= 0) return;
      ctx.globalAlpha = opacity;
      ctx.drawImage(layer.lens, -200, -200, 400, 400);
      ctx.save();
      ctx.scale(1, 0.285 + tilt * 0.3);
      ctx.rotate(angle);
      ctx.drawImage(layer.disk, -290, -290, 580, 580);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = opacity * light * 0.2;
      if (light > 0) ctx.drawImage(layer.disk, -290, -290, 580, 580);
      ctx.restore();
    }
    paint(active, 1 - calm);
    paint(quiet, calm);
    ctx.restore();
  }
  function core(ctx: Context, r: number, angle: number, calm: number) {
    const { hot, primary } = calm > 0.5 ? quiet : active;
    ctx.save();
    ctx.fillStyle = colors?.core ?? "#000000";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, tau);
    ctx.fill();
    arc(ctx, r + 1, 0, tau, hot, 1.9, 1);
    arc(ctx, r + 3, angle, angle + Math.PI, primary, 1, 0.85);
    arc(ctx, r + 2, angle + 1, angle + 2, "white", 1.3, 1);
    ctx.restore();
  }
  return { draw, core };
}

export function coreRadius(time: number) {
  return radius * (1.015 - 0.015 * Math.cos((tau * time) / 4.6));
}
