import { useEffect, useRef } from "react";
import { mountScene } from "../engine";
import type { BlackHoleHeroProps } from "../../../blackHoleTypes";

export function useBlackHole(props: BlackHoleHeroProps) {
  const root = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof mountScene>>(undefined);
  const current = useRef(props);
  const { preset, colors, leads, enableObjections, objections } = props;
  useEffect(() => {
    current.current = props;
    scene.current?.update(props);
  }, [props]);
  useEffect(() => {
    if (!root.current) return;
    const instance = mountScene(root.current, current.current);
    scene.current = instance;
    return () => {
      instance?.destroy();
      scene.current = undefined;
    };
  }, [
    preset,
    colors?.core,
    colors?.ringPrimary,
    colors?.ringSecondary,
    colors?.calmAccent,
    leads.length,
    enableObjections,
    objections?.length,
  ]);
  return root;
}
