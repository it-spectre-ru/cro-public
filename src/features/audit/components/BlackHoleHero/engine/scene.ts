import { budgets, tau } from "./constants";
import { coreRadius, createDisk } from "./disk";
import { clamp, createDust, createFlow } from "./flow";
import type { BlackHoleHeroProps } from "../../../blackHoleTypes";

export function mountScene(root: HTMLElement, options: BlackHoleHeroProps) {
  const canvas = root.querySelector("canvas")!;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  const flow = createFlow(root),
    dust = createDust();
  let visible = false,
    frame = 0,
    last = 0,
    elapsed = 0,
    samples = 0,
    slow = 0;
  let width = 0,
    particles = 0,
    tier = -1,
    ratio = 1;
  let time = 0,
    calm = Number(options.isPausedByCTA),
    speed = 1 - 0.78 * calm,
    spin = 0;
  let tilt = 0,
    px = 0,
    py = 0,
    inside = false,
    scroll = 0,
    target = 0;
  let disk: ReturnType<typeof createDisk>;

  function draw(dt: number) {
    if (!width || !ctx) return;
    const still = reduced.matches;
    const paused = options.isPausedByCTA;
    const ease = 1 - Math.exp(-dt * 7);
    calm = still ? Number(paused) : clamp(calm + (paused ? 1 : -1) * dt * 2);
    speed += ((paused ? 0.22 : 1) - speed) * ease;
    const rate = speed * Math.max(0.5, Math.min(2, options.speed ?? 1));
    time += dt * rate;
    spin += dt * rate * 0.065;
    tilt += ((inside ? clamp(0.5 + (px + py * 0.4) / 510) * 0.24 - 0.12 : 0) - tilt) * ease;
    scroll += (target - scroll) * ease;
    const zoom = still ? 1 : 1 + 0.12 * scroll;
    const scale = width / 600;
    const phase = still ? 0 : time;
    const core = coreRadius(phase);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(scale * ratio, scale * ratio);
    dust(ctx, particles, phase, dt, px, py, inside && !still);
    disk.draw(ctx, (phase * tau) / 15, still ? 0 : tilt, calm, still ? 0 : scroll);
    disk.core(ctx, core, (phase * tau) / 15, calm);
    flow.update(ctx, dt, rate, still ? 0 : spin, calm, core, scale, still);
    root.style.transform = zoom === 1 ? "" : `scale(${zoom})`;
  }
  function tick(now: number) {
    const delta = Math.max(0, now - last);
    last = now;
    elapsed += delta;
    if (++samples === 60) {
      slow = elapsed / samples > 22 ? slow + 1 : 0;
      if (slow >= 2) {
        particles = Math.max(32, Math.floor(particles * 0.7));
        slow = 0;
      }
      elapsed = 0;
      samples = 0;
    }
    draw(Math.min(0.05, delta / 1000));
    frame = requestAnimationFrame(tick);
  }
  function onScroll() {
    if (!visible || reduced.matches) return;
    const hero = root.parentElement!;
    target = clamp(-hero.getBoundingClientRect().top / hero.offsetHeight);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden) return;
    onScroll();
    if (reduced.matches) {
      draw(0);
      return;
    }
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function resize() {
    const next = window.innerWidth >= 1024 ? 2 : window.innerWidth >= 768 ? 1 : 0;
    if (next !== tier) {
      tier = next;
      particles = budgets[tier].dust;
      flow.resize(budgets[tier].cards);
      inside = false;
    }
    const nextRatio = Math.min(window.devicePixelRatio || 1, 2);
    if (width !== root.clientWidth || ratio !== nextRatio) {
      width = root.clientWidth;
      ratio = nextRatio;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(root.clientHeight * ratio);
      disk = createDisk(Math.max(1, (width * ratio) / 600), options.preset, options.colors);
    }
    onScroll();
    if (visible && !document.hidden) draw(0);
  }
  function pointer(event: PointerEvent) {
    if (!tier || !fine.matches || reduced.matches) return;
    const rect = root.getBoundingClientRect();
    px = ((event.clientX - rect.left) * 600) / rect.width - 300;
    py = ((event.clientY - rect.top) * 500) / rect.height - 250;
    inside = true;
  }
  function leave() {
    inside = false;
  }
  function burst() {
    if (options.enableClickBurst && !reduced.matches && !options.isPausedByCTA) flow.burst();
  }
  const size = new ResizeObserver(resize);
  const view = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  resize();
  size.observe(root);
  view.observe(root);
  root.addEventListener("pointermove", pointer);
  root.addEventListener("pointerleave", leave);
  root.addEventListener("click", burst);
  window.addEventListener("resize", resize);
  window.addEventListener("scroll", onScroll, { passive: true });
  reduced.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  return {
    update(next: BlackHoleHeroProps) {
      options = next;
      if (reduced.matches && visible) draw(0);
    },
    destroy() {
      cancelAnimationFrame(frame);
      size.disconnect();
      view.disconnect();
      root.removeEventListener("pointermove", pointer);
      root.removeEventListener("pointerleave", leave);
      root.removeEventListener("click", burst);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", onScroll);
      reduced.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    },
  };
}
