import { MessageSquareWarning } from "lucide-react";
import { useBlackHole } from "./hooks";
import { icons, slots } from "./constants";
import type { BlackHoleHeroProps } from "../../blackHoleTypes";

export function BlackHoleHero(props: BlackHoleHeroProps) {
  const { leads, size, className, objections, enableObjections } = props;
  const ref = useBlackHole(props);
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`relative isolate w-[clamp(300px,87vw,340px)] md:w-[420px] lg:w-[clamp(520px,46vw,590px)] aspect-[6/5] shrink-0 select-none ${className ?? ""}`}
      style={{ width: size }}
    >
      <canvas className="absolute inset-0 size-full [mask-image:radial-gradient(ellipse_closest-side,black_76%,transparent)]" />
      {leads.length > 0 &&
        slots.map((i) => {
          const item = leads[i % leads.length];
          const Icon = icons[item.icon ?? "form"];
          return (
            <div
              key={i}
              className="pointer-events-none absolute top-1/2 left-1/2 opacity-0 will-change-transform"
            >
              <div className="relative flex items-center gap-1.5 rounded-full border border-white bg-white/95 px-2.5 py-1.5 text-[11px] leading-none font-bold whitespace-nowrap text-[#202741] shadow-[0_6px_20px_#303e7620,0_1px_4px_#29355c17,inset_0_0_0_1px_#e8eaf490] md:px-3 md:py-2 md:text-xs lg:gap-2 lg:px-3.5 lg:py-2.5 lg:text-[13px]">
                <Icon className="size-4 text-[#294edb] lg:size-[18px]" />
                <span className="md:hidden">{item.shortLabel ?? item.label}</span>
                <span className="hidden md:inline">{item.label}</span>
                {item.value && <strong>{item.value}</strong>}
                <span className="absolute inset-0 rounded-full bg-red-500/15 opacity-0 ring-1 ring-red-400/70">
                  <Icon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 bg-white text-red-500 md:left-3 lg:left-3.5 lg:size-[18px]" />
                </span>
              </div>
              {enableObjections && objections?.length ? (
                <span
                  hidden
                  className="absolute top-1/2 left-1/2 -translate-1/2 items-center gap-1 rounded-full bg-white/90 px-3 py-2 text-xs whitespace-nowrap text-slate-500"
                >
                  <MessageSquareWarning size={14} />
                  {objections[i % objections.length]}
                </span>
              ) : null}
            </div>
          );
        })}
    </div>
  );
}
