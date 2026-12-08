"use client";

import { useEffect, useRef, useState } from "react";
import { formatEurosParts } from "@/lib/format";

/** Courbe partagée avec la transition CSS de la jauge (cubic-bezier(0.33, 1, 0.68, 1)). */
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/** Fait défiler fluidement une valeur numérique de la valeur affichée vers la nouvelle cible. */
export function useAnimatedNumber(target: number, durationMs = 2200): number {
  const [display, setDisplay] = useState(target);
  const displayRef = useRef(target);

  useEffect(() => {
    const from = displayRef.current;
    if (from === target) return;

    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const value = Math.round(from + (target - from) * easeOutCubic(t));
      displayRef.current = value;
      setDisplay(value);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);

  return display;
}

interface AmountProps {
  cents: number;
  durationMs?: number;
  className?: string;
  /** Style du symbole « € » (affiché après une espace insécable). */
  symbolClassName?: string;
}

/** Montant en euros qui « compte » jusqu'à sa nouvelle valeur. */
export default function AnimatedAmount({ cents, durationMs, className, symbolClassName }: AmountProps) {
  const display = useAnimatedNumber(cents, durationMs);
  const { value, symbol } = formatEurosParts(display);
  return (
    <span className={className}>
      {value}
      <span className={symbolClassName}>
        {" "}
        {symbol}
      </span>
    </span>
  );
}

interface PercentProps {
  cents: number;
  goalCents: number;
  durationMs?: number;
  className?: string;
  symbolClassName?: string;
}

/** Pourcentage de l'objectif, synchronisé avec le compteur et la jauge. */
export function AnimatedPercent({ cents, goalCents, durationMs, className, symbolClassName }: PercentProps) {
  const display = useAnimatedNumber(cents, durationMs);
  const percent = Math.floor((display / goalCents) * 100);
  return (
    <span className={className}>
      {percent}
      <span className={symbolClassName}>{" "}%</span>
    </span>
  );
}
