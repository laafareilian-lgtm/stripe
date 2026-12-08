"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import confetti from "canvas-confetti";
import { QRCodeSVG } from "qrcode.react";
import {
  CircleCheck,
  CreditCard,
  HandHeart,
  Heart,
  PartyPopper,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Target,
  WifiOff,
} from "lucide-react";
import AnimatedAmount, { AnimatedPercent } from "@/components/AnimatedAmount";
import DonationFeed from "@/components/DonationFeed";
import { BRAND_COLORS, BRAND_EMBLEM, BRAND_NAME, CONFETTI_COLORS } from "@/lib/brand";
import { getBrowserSupabase } from "@/lib/supabase-browser";
import { displayName, formatEuros, formatEurosPrecise } from "@/lib/format";
import type { Donation } from "@/lib/types";

const FEED_SIZE = 5;
const MILESTONES = [0.25, 0.5, 0.75];
const COUNT_DURATION_MS = 2200;
const parsedGoal = Number(process.env.NEXT_PUBLIC_GOAL_AMOUNT);
const GOAL_CENTS = (Number.isFinite(parsedGoal) && parsedGoal > 0 ? parsedGoal : 5000) * 100;
const PAYMENT_LINK = process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK ?? "";
const EVENT_TITLE = process.env.NEXT_PUBLIC_EVENT_TITLE || "Cagnotte solidaire";

type Status = "connecting" | "live" | "offline";

// Cœur (repère 0–334) pour des confettis aux couleurs de l'ASBL
const HEART_PATH =
  "M167 72c19,-38 37,-56 75,-56 42,0 76,33 76,75 0,76 -76,151 -151,227 -76,-76 -151,-151 -151,-227 0,-42 33,-75 75,-75 38,0 57,18 76,56z";
let heartShape: confetti.Shape | null = null;

function fireConfetti() {
  heartShape ??= confetti.shapeFromPath({ path: HEART_PATH });
  const shapes: confetti.Shape[] = ["circle", "square", heartShape];
  const colors = CONFETTI_COLORS;
  // Taille proportionnelle à l'écran (maquette pensée en 1920 px de large)
  const scalar = Math.max(1, window.innerWidth / 1200);
  const end = Date.now() + 2500;
  const frame = () => {
    confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0, y: 0.7 }, colors, shapes, scalar });
    confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1, y: 0.7 }, colors, shapes, scalar });
    if (Date.now() < end) requestAnimationFrame(frame);
  };
  confetti({
    particleCount: 200,
    spread: 120,
    startVelocity: 55,
    origin: { x: 0.35, y: 0.45 },
    colors,
    shapes,
    scalar: scalar * 1.15,
  });
  frame();
}

/** Taille du montant géant selon son nombre de chiffres (la colonne fait 75rem). */
function amountSizeClass(cents: number): string {
  const digits = String(Math.round(cents / 100)).length;
  if (digits <= 6) return "text-[12.5rem]";
  if (digits === 7) return "text-[10.5rem]";
  return "text-[8.5rem]";
}

export default function DonationScreen() {
  const [totalCents, setTotalCents] = useState(0);
  const [recent, setRecent] = useState<Donation[]>([]);
  const [lastGift, setLastGift] = useState<Donation | null>(null);
  const [status, setStatus] = useState<Status>("connecting");
  const [error, setError] = useState<string | null>(null);
  const [flashKey, setFlashKey] = useState(0);
  const [now, setNow] = useState(0);
  const seenIds = useRef(new Set<string>());
  const amountRef = useRef<HTMLDivElement>(null);
  const gaugeRef = useRef<HTMLDivElement>(null);

  // Halo orange sur la jauge + « pop » du montant à chaque nouveau don
  useEffect(() => {
    if (flashKey === 0) return;
    gaugeRef.current?.animate(
      [
        { boxShadow: "0 0 0 0 rgba(230,102,55,0)" },
        { boxShadow: "0 0 4rem 0.75rem rgba(230,102,55,0.55)", offset: 0.2 },
        { boxShadow: "0 0 0 0 rgba(230,102,55,0)" },
      ],
      { duration: 1800, easing: "ease-out" },
    );
    amountRef.current?.animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.05)", offset: 0.25 }, { transform: "scale(1)" }],
      { duration: 900, easing: "ease-out" },
    );
  }, [flashKey]);

  const loadInitial = useCallback(async () => {
    try {
      const supabase = getBrowserSupabase();
      const [totalRes, recentRes] = await Promise.all([
        supabase.rpc("donations_total"),
        supabase
          .from("donations")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(FEED_SIZE),
      ]);
      if (totalRes.error) throw totalRes.error;
      if (recentRes.error) throw recentRes.error;
      const rows = (recentRes.data ?? []) as Donation[];
      rows.forEach((d) => seenIds.current.add(d.id));
      setTotalCents(Number(totalRes.data ?? 0));
      setRecent(rows);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur de chargement");
    }
  }, []);

  // Horloge pour « il y a X min »
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 20_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  // Chargement initial + abonnement Realtime
  useEffect(() => {
    let supabase;
    try {
      supabase = getBrowserSupabase();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Configuration Supabase manquante";
      const t = setTimeout(() => {
        setError(message);
        setStatus("offline");
      }, 0);
      return () => clearTimeout(t);
    }

    const channel = supabase
      .channel("donations-live")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "donations" },
        (payload) => {
          const donation = payload.new as Donation;
          if (seenIds.current.has(donation.id)) return;
          seenIds.current.add(donation.id);
          setTotalCents((t) => t + donation.amount_cents);
          setRecent((list) => [donation, ...list].slice(0, FEED_SIZE));
          setLastGift(donation);
          setFlashKey((k) => k + 1);
          fireConfetti();
        },
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "donations" },
        () => {
          // Suppression / remise à zéro depuis l'admin : on resynchronise.
          void loadInitial();
        },
      )
      .subscribe((s) => {
        if (s === "SUBSCRIBED") {
          setStatus("live");
          // (Re)synchronise à chaque (re)connexion pour ne rater aucun don.
          void loadInitial();
        } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") {
          setStatus("offline");
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadInitial]);

  const fill = Math.min(100, (totalCents / GOAL_CENTS) * 100);
  const visibleFill = totalCents > 0 ? Math.max(fill, 3) : 0;
  const reached = totalCents >= GOAL_CENTS;
  const giftName = lastGift?.donor_name?.trim() ? displayName(lastGift.donor_name) : null;

  return (
    <main className="event-screen relative flex h-dvh w-full select-none items-center justify-center overflow-hidden bg-brand-cream font-display text-brand-navy">
      {/* Décor : halos aux couleurs du logo + liseré signature */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="bg-glow absolute -left-[8%] -top-[35%] size-[90vh] rounded-full bg-brand-teal/30 blur-[140px]" />
        <div className="bg-glow absolute -bottom-[45%] left-[25%] size-[90vh] rounded-full bg-brand-peach/40 blur-[150px] [animation-delay:-7s]" />
        <div className="absolute inset-x-0 top-0 h-2 bg-linear-to-r from-brand-teal via-brand-peach to-brand-orange" />
      </div>

      {/* Scène 16:9 (1920×1080 de référence) */}
      <div className="relative z-10 flex h-[67.5rem] w-[120rem] gap-12 px-14 pb-12 pt-12">
        {/* ── Colonne principale ─────────────────────────────────────────── */}
        <section className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center gap-6">
            <Image
              src={BRAND_EMBLEM.src}
              alt={BRAND_NAME}
              width={BRAND_EMBLEM.width}
              height={BRAND_EMBLEM.height}
              quality={90}
              sizes="8vw"
              preload
              className="h-36 w-auto shrink-0 drop-shadow-[0_0.5rem_1rem_rgba(36,64,85,0.15)]"
            />
            <div className="min-w-0 flex-1">
              <p className="text-2xl font-semibold uppercase tracking-[0.32em] text-brand-teal-deep">
                {BRAND_NAME}
              </p>
              <h1 className="mt-1 truncate text-[3.5rem] font-extrabold leading-tight tracking-tight">
                {EVENT_TITLE}
              </h1>
            </div>
            <LiveStatus status={status} />
          </header>

          {/* Montant + jauge */}
          <div className="flex flex-1 flex-col justify-center">
            <div className="flex h-14 items-center gap-6">
              <p className="flex items-center gap-3 text-3xl font-bold uppercase tracking-[0.25em] text-brand-teal-deep">
                <Heart className="size-8 fill-brand-orange text-brand-orange" />
                Déjà récoltés
              </p>
              {lastGift && (
                <span
                  key={lastGift.id}
                  className="gift-pop inline-flex items-center gap-3 rounded-full bg-brand-orange px-6 py-2 text-2xl font-extrabold text-white shadow-[0_0.75rem_1.5rem_-0.5rem_rgba(230,102,55,0.6)]"
                >
                  +{formatEurosPrecise(lastGift.amount_cents)}
                  <span className="font-semibold text-white/90">
                    · Merci{giftName ? ` ${giftName}` : ""} !
                  </span>
                </span>
              )}
            </div>

            <div ref={amountRef} className="origin-left">
              <AnimatedAmount
                cents={totalCents}
                durationMs={COUNT_DURATION_MS}
                className={`block font-black leading-[1.02] tracking-tight tabular-nums text-brand-navy ${amountSizeClass(totalCents)}`}
                symbolClassName="text-[0.5em] font-extrabold text-brand-orange"
              />
            </div>

            <div className="mt-8">
              <div className="mb-4 flex items-end justify-between gap-6">
                <span className="flex items-center gap-3 text-3xl font-bold text-brand-navy/75">
                  {reached ? (
                    <>
                      <PartyPopper className="size-9 text-brand-orange" />
                      Objectif de {formatEuros(GOAL_CENTS)} atteint, merci !
                    </>
                  ) : (
                    <>
                      <Target className="size-9 text-brand-teal-deep" />
                      Objectif {formatEuros(GOAL_CENTS)}
                    </>
                  )}
                </span>
                <AnimatedPercent
                  cents={totalCents}
                  goalCents={GOAL_CENTS}
                  durationMs={COUNT_DURATION_MS}
                  className="text-7xl font-black leading-none tabular-nums text-brand-orange"
                  symbolClassName="text-5xl"
                />
              </div>

              {/* Jauge : le dégradé du logo se dévoile à mesure qu'on approche de l'objectif */}
              <div
                ref={gaugeRef}
                className="relative h-16 rounded-full bg-white shadow-[inset_0_0.15rem_0.5rem_rgba(36,64,85,0.15)] ring-1 ring-brand-navy/10"
              >
                <div className="absolute inset-1.5 drop-shadow-[0_0_0.75rem_rgba(230,102,55,0.45)]">
                  <div
                    className="gauge-shimmer absolute inset-0 overflow-hidden rounded-full bg-linear-to-r from-brand-teal via-brand-peach to-brand-orange transition-[clip-path] duration-[2200ms] ease-[cubic-bezier(0.33,1,0.68,1)]"
                    style={{ clipPath: `inset(0 ${100 - visibleFill}% 0 0 round 9999px)` }}
                  />
                  {MILESTONES.map((m) => (
                    <span
                      key={m}
                      className={`absolute inset-y-2 w-1 -translate-x-1/2 rounded-full transition-colors duration-700 ${
                        fill >= m * 100 ? "bg-white/85" : "bg-brand-navy/15"
                      }`}
                      style={{ left: `${m * 100}%` }}
                    />
                  ))}
                </div>
              </div>

              {/* Paliers */}
              <div className="relative mx-1.5 mt-3 h-9">
                {MILESTONES.map((m) => {
                  const hit = totalCents >= GOAL_CENTS * m;
                  return (
                    <span
                      key={m}
                      className={`absolute top-0 flex -translate-x-1/2 items-center gap-2 text-2xl font-bold tabular-nums transition-colors duration-700 ${
                        hit ? "text-brand-teal-deep" : "text-brand-navy/35"
                      }`}
                      style={{ left: `${m * 100}%` }}
                    >
                      {hit ? (
                        <CircleCheck className="size-6" />
                      ) : (
                        <span className="size-4 rounded-full border-2 border-current" />
                      )}
                      {formatEuros(GOAL_CENTS * m)}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Fil des 5 derniers dons */}
          <div>
            <p className="mb-4 flex items-center gap-3 text-xl font-bold uppercase tracking-[0.25em] text-brand-teal-deep">
              <Sparkles className="size-6 text-brand-orange" />
              Derniers dons
            </p>
            {error ? (
              <div className="flex h-32 items-center gap-4 rounded-3xl bg-red-50 px-8 text-2xl font-semibold text-red-700 ring-1 ring-red-200">
                <WifiOff className="size-8 shrink-0" />
                <span className="line-clamp-2">{error}</span>
              </div>
            ) : (
              <DonationFeed donations={recent} slots={FEED_SIZE} now={now} />
            )}
          </div>
        </section>

        {/* ── Carte don (QR code) ────────────────────────────────────────── */}
        <aside className="relative flex w-[35rem] shrink-0 flex-col items-center overflow-hidden rounded-[2.5rem] bg-linear-to-b from-brand-navy to-brand-navy-deep px-10 pb-10 pt-12 text-center text-white shadow-[0_2rem_4rem_-1.5rem_rgba(23,44,60,0.6)]">
          <div className="absolute inset-x-0 top-0 h-2 bg-linear-to-r from-brand-teal via-brand-peach to-brand-orange" />
          <div aria-hidden className="pointer-events-none absolute -right-28 -top-28 size-96 rounded-full bg-brand-teal/25 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-24 size-96 rounded-full bg-brand-orange/25 blur-3xl" />

          <span className="relative inline-flex items-center gap-3 rounded-full bg-brand-orange px-6 py-2.5 text-xl font-bold uppercase tracking-[0.2em] shadow-[0_0.75rem_1.5rem_-0.5rem_rgba(230,102,55,0.7)]">
            <HandHeart className="size-7" />
            Faire un don
          </span>

          <h2 className="relative mt-6 text-balance text-[2.75rem] font-extrabold leading-[1.1] tracking-tight">
            Scannez pour soutenir l&apos;action
          </h2>

          <div className="relative mt-8 w-full">
            <div
              aria-hidden
              className="qr-halo absolute -inset-3 rounded-[2.75rem] bg-linear-to-br from-brand-teal via-brand-peach to-brand-orange blur-xl"
            />
            <div className="relative rounded-[2.25rem] bg-linear-to-br from-brand-teal via-brand-peach to-brand-orange p-2">
              <div className="aspect-square rounded-[1.9rem] bg-white p-5">
                {PAYMENT_LINK ? (
                  <QRCodeSVG
                    value={PAYMENT_LINK}
                    size={512}
                    level="M"
                    marginSize={2}
                    bgColor="#ffffff"
                    fgColor={BRAND_COLORS.navyDeep}
                    title="QR code : faire un don"
                    style={{ width: "100%", height: "100%" }}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center px-6 text-2xl font-semibold text-brand-orange-deep">
                    NEXT_PUBLIC_STRIPE_PAYMENT_LINK non configuré
                  </div>
                )}
              </div>
            </div>
          </div>

          <p className="relative mt-6 flex items-center justify-center gap-3 text-2xl font-semibold text-brand-peach">
            <ScanLine className="size-7" />
            Visez avec l&apos;appareil photo
          </p>

          <div className="relative mt-auto space-y-2 text-xl">
            <p className="flex items-center justify-center gap-3 text-white/80">
              <CreditCard className="size-6 text-brand-teal" />
              Carte · Apple Pay · Google Pay
            </p>
            <p className="flex items-center justify-center gap-3 font-semibold text-brand-teal">
              <ShieldCheck className="size-6" />
              Paiement sécurisé · Chaque euro compte
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}

function LiveStatus({ status }: { status: Status }) {
  const styles: Record<Status, string> = {
    live: "bg-brand-teal-soft text-brand-teal-deep ring-brand-teal/50",
    connecting: "bg-brand-peach-soft text-brand-orange-deep ring-brand-peach/70",
    offline: "bg-red-50 text-red-700 ring-red-200",
  };
  const label = status === "live" ? "En direct" : status === "connecting" ? "Connexion…" : "Hors ligne";
  return (
    <div
      className={`flex shrink-0 items-center gap-3 rounded-full px-6 py-3 text-xl font-bold uppercase tracking-[0.2em] ring-1 ${styles[status]}`}
    >
      {status === "offline" ? (
        <WifiOff className="size-6" />
      ) : (
        <span className="relative flex size-3.5">
          {status === "live" && (
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand-teal-deep opacity-60" />
          )}
          <span
            className={`relative inline-flex size-3.5 rounded-full ${
              status === "live" ? "bg-brand-teal-deep" : "bg-brand-orange"
            }`}
          />
        </span>
      )}
      {label}
    </div>
  );
}
