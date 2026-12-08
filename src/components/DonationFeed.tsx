"use client";

import { useLayoutEffect, useRef } from "react";
import { Heart } from "lucide-react";
import { displayName, formatEurosPrecise, timeAgo } from "@/lib/format";
import type { Donation } from "@/lib/types";

const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

interface Props {
  donations: Donation[];
  slots: number;
  now: number;
}

/**
 * Fil des derniers dons.
 * - premier affichage : apparition en cascade ;
 * - nouveau don : la carte arrive avec un rebond, les autres glissent d'une case (FLIP).
 */
export default function DonationFeed({ donations, slots, now }: Props) {
  const nodes = useRef(new Map<string, HTMLLIElement>());
  const lastPositions = useRef(new Map<string, number>());
  const hasShown = useRef(false);

  useLayoutEffect(() => {
    const positions = new Map<string, number>();
    donations.forEach((d, index) => {
      const el = nodes.current.get(d.id);
      if (!el) return;
      const left = el.getBoundingClientRect().left;
      positions.set(d.id, left);
      const previous = lastPositions.current.get(d.id);

      if (previous !== undefined) {
        const dx = previous - left;
        if (Math.abs(dx) > 0.5) {
          el.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], {
            duration: 900,
            easing: EASE_OUT,
          });
        }
      } else if (!hasShown.current) {
        el.animate(
          [
            { opacity: 0, transform: "translateY(1.5rem)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 700, delay: 150 + index * 110, easing: EASE_OUT, fill: "backwards" },
        );
      } else {
        el.animate(
          [
            { opacity: 0, transform: "translateY(-2.5rem) scale(0.6)" },
            { opacity: 1, transform: "translateY(0) scale(1.07)", offset: 0.6 },
            { opacity: 1, transform: "none" },
          ],
          { duration: 950, easing: EASE_OUT },
        );
      }
    });
    lastPositions.current = positions;
    if (donations.length > 0) hasShown.current = true;
  }, [donations]);

  if (donations.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-brand-teal/50 bg-white/50 text-3xl font-semibold text-brand-teal-deep">
        <Heart className="size-9 fill-brand-orange text-brand-orange" />
        Soyez la première personne à faire un don !
      </div>
    );
  }

  const placeholders = Math.max(0, slots - donations.length);

  return (
    <ul className="grid gap-4" style={{ gridTemplateColumns: `repeat(${slots}, minmax(0, 1fr))` }}>
      {donations.map((d, i) => {
        const newest = i === 0;
        return (
          <li
            key={d.id}
            ref={(el) => {
              if (!el) return;
              nodes.current.set(d.id, el);
              return () => {
                nodes.current.delete(d.id);
              };
            }}
            className={`relative flex h-32 min-w-0 flex-col justify-center overflow-hidden rounded-3xl bg-white px-6 shadow-[0_0.75rem_2rem_-1rem_rgba(36,64,85,0.35)] ${
              newest ? "ring-2 ring-brand-orange/70" : "ring-1 ring-brand-navy/10"
            }`}
          >
            {newest && (
              <span className="absolute inset-x-0 top-0 h-1.5 bg-linear-to-r from-brand-teal via-brand-peach to-brand-orange" />
            )}
            <span
              className={`truncate text-4xl font-black tabular-nums leading-tight ${
                newest ? "text-brand-orange" : "text-brand-navy"
              }`}
            >
              {formatEurosPrecise(d.amount_cents)}
            </span>
            <span className="truncate text-2xl font-semibold leading-snug text-brand-navy/85">
              {displayName(d.donor_name)}
            </span>
            <span className="truncate text-lg font-medium text-brand-navy/50">
              {now > 0 ? timeAgo(d.created_at, now) : " "}
            </span>
          </li>
        );
      })}
      {Array.from({ length: placeholders }, (_, i) => (
        <li
          key={`slot-${i}`}
          aria-hidden
          className="flex h-32 items-center justify-center rounded-3xl border-2 border-dashed border-brand-navy/10"
        >
          <Heart className="size-8 text-brand-navy/10" />
        </li>
      ))}
    </ul>
  );
}
