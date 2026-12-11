"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import {
  Banknote,
  FlaskConical,
  Loader2,
  Lock,
  LogOut,
  MonitorPlay,
  RefreshCw,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { BRAND_EMBLEM, BRAND_NAME } from "@/lib/brand";
import { formatEurosPrecise } from "@/lib/format";
import type { Donation } from "@/lib/types";

type AuthState = "checking" | "out" | "in";

const SOURCE_LABEL: Record<string, string> = {
  stripe: "Stripe",
  manual: "Espèces / virement",
  test: "Test",
};

async function api<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Erreur ${res.status}`);
  return data;
}

export default function AdminPanel() {
  const [auth, setAuth] = useState<AuthState>("checking");
  const [password, setPassword] = useState("");
  const [donations, setDonations] = useState<Donation[]>([]);
  const [totalCents, setTotalCents] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [amount, setAmount] = useState("");
  const [donorName, setDonorName] = useState("");
  const [resetOpen, setResetOpen] = useState(false);
  const [resetText, setResetText] = useState("");

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ donations: Donation[]; totalCents: number }>("/api/admin/donations");
      setDonations(data.donations);
      setTotalCents(data.totalCents);
    } catch (e) {
      const text = e instanceof Error ? e.message : "Erreur";
      if (text === "Non autorisé") setAuth("out");
      else setMessage({ kind: "error", text });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api<{ authenticated: boolean }>("/api/admin/login");
        if (cancelled) return;
        setAuth(data.authenticated ? "in" : "out");
        if (data.authenticated) await refresh();
      } catch {
        if (!cancelled) setAuth("out");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const run = async (action: () => Promise<void>, success: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ kind: "ok", text: success });
      await refresh();
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setBusy(false);
    }
  };

  const login = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await api("/api/admin/login", { method: "POST", body: JSON.stringify({ password }) });
      setPassword("");
      setAuth("in");
      await refresh();
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Erreur" });
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await api("/api/admin/login", { method: "DELETE" }).catch(() => undefined);
    setAuth("out");
    setDonations([]);
  };

  const addTest = () =>
    run(
      () =>
        api("/api/admin/donations", {
          method: "POST",
          body: JSON.stringify({ amountCents: 5000, donorName: "Don test", source: "test" }),
        }).then(() => undefined),
      "Don test de 50 € ajouté",
    );

  const addManual = (e: FormEvent) => {
    e.preventDefault();
    const euros = Number(amount.replace(",", "."));
    if (!Number.isFinite(euros) || euros <= 0) {
      setMessage({ kind: "error", text: "Montant invalide" });
      return;
    }
    const cents = Math.round(euros * 100);
    void run(
      () =>
        api("/api/admin/donations", {
          method: "POST",
          body: JSON.stringify({ amountCents: cents, donorName, source: "manual" }),
        }).then(() => {
          setAmount("");
          setDonorName("");
        }),
      `Don de ${formatEurosPrecise(cents)} enregistré`,
    );
  };

  const remove = (d: Donation) => {
    if (!window.confirm(`Supprimer le don de ${formatEurosPrecise(d.amount_cents)} ?`)) return;
    void run(
      () => api(`/api/admin/donations?id=${encodeURIComponent(d.id)}`, { method: "DELETE" }).then(() => undefined),
      "Don supprimé",
    );
  };

  // Confirmation dans la page (les popups prompt/confirm peuvent être bloquées par le navigateur)
  const resetConfirmed = resetText.trim().toUpperCase() === "RESET";

  const reset = (e: FormEvent) => {
    e.preventDefault();
    if (!resetConfirmed) return;
    void run(
      () =>
        api("/api/admin/donations?all=true", { method: "DELETE" }).then(() => {
          setResetOpen(false);
          setResetText("");
        }),
      "Compteur remis à zéro",
    );
  };

  if (auth === "checking") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-brand-ink text-white">
        <Loader2 className="h-8 w-8 animate-spin text-brand-teal" />
      </main>
    );
  }

  if (auth === "out") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-brand-ink p-6 text-white">
        <BrandRibbon />
        <form
          onSubmit={login}
          className="w-full max-w-sm space-y-4 rounded-2xl border border-white/10 bg-white/5 p-8 shadow-xl"
        >
          <div className="flex flex-col items-center gap-3 pb-2 text-center">
            <BrandMedallion className="h-20 w-20" />
            <p className="font-display text-xs font-semibold uppercase tracking-[0.3em] text-brand-teal">
              {BRAND_NAME}
            </p>
            <h1 className="flex items-center gap-2 font-display text-xl font-bold">
              <Lock className="h-5 w-5 text-brand-orange" /> Administration
            </h1>
          </div>
          <input
            type="password"
            autoFocus
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mot de passe"
            className="w-full rounded-lg border border-white/15 bg-black/40 px-4 py-3 outline-none focus:border-brand-teal"
          />
          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-orange px-4 py-3 font-semibold text-white hover:bg-brand-orange-deep disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Se connecter
          </button>
          {message && <p className="text-sm text-red-300">{message.text}</p>}
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-brand-ink p-6 text-white md:p-10">
      <BrandRibbon />
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <BrandMedallion className="h-14 w-14" />
            <div>
              <p className="font-display text-xs font-semibold uppercase tracking-[0.3em] text-brand-teal">
                {BRAND_NAME}
              </p>
              <h1 className="font-display text-2xl font-bold">Administration de la cagnotte</h1>
              <p className="text-white/60">
                Total actuel :{" "}
                <span className="font-semibold text-brand-peach">{formatEurosPrecise(totalCents)}</span> ·{" "}
                {donations.length} don(s)
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/10"
            >
              <MonitorPlay className="h-4 w-4" /> Écran
            </a>
            <button
              onClick={() => void refresh()}
              className="flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/10"
            >
              <RefreshCw className="h-4 w-4" /> Actualiser
            </button>
            <button
              onClick={() => void logout()}
              className="flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/10"
            >
              <LogOut className="h-4 w-4" /> Déconnexion
            </button>
          </div>
        </header>

        {message && (
          <div
            className={`rounded-lg px-4 py-3 text-sm ${
              message.kind === "ok" ? "bg-brand-teal/15 text-brand-teal" : "bg-red-500/15 text-red-200"
            }`}
          >
            {message.text}
          </div>
        )}

        <section className="grid gap-4 md:grid-cols-3">
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-white/5 p-6">
            <div>
              <h2 className="flex items-center gap-2 font-semibold">
                <FlaskConical className="h-5 w-5 text-brand-teal" /> Tester l&apos;écran
              </h2>
              <p className="mt-1 text-sm text-white/60">Déclenche les confettis et l&apos;animation.</p>
            </div>
            <button
              onClick={() => void addTest()}
              disabled={busy}
              className="rounded-lg bg-brand-teal px-4 py-3 font-semibold text-brand-ink hover:bg-brand-teal/85 disabled:opacity-60"
            >
              +50 € don test
            </button>
          </div>

          <form
            onSubmit={addManual}
            className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-6 md:col-span-2"
          >
            <h2 className="flex items-center gap-2 font-semibold">
              <Banknote className="h-5 w-5 text-brand-peach" /> Don sur place (espèces / virement)
            </h2>
            <div className="flex flex-wrap gap-3">
              <input
                inputMode="decimal"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Montant en €"
                className="w-36 rounded-lg border border-white/15 bg-black/40 px-4 py-3 outline-none focus:border-brand-teal"
              />
              <input
                value={donorName}
                onChange={(e) => setDonorName(e.target.value)}
                placeholder="Prénom (optionnel)"
                maxLength={80}
                className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/40 px-4 py-3 outline-none focus:border-brand-teal"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-brand-orange px-5 py-3 font-semibold text-white hover:bg-brand-orange-deep disabled:opacity-60"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/5">
          <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
            <h2 className="font-semibold">Dons enregistrés (200 derniers)</h2>
            <button
              onClick={() => {
                setResetOpen((open) => !open);
                setResetText("");
              }}
              disabled={busy}
              className="flex items-center gap-2 rounded-lg bg-red-500/20 px-3 py-2 text-sm font-semibold text-red-200 hover:bg-red-500/30 disabled:opacity-60"
            >
              <RotateCcw className="h-4 w-4" /> {resetOpen ? "Annuler" : "Remettre à zéro"}
            </button>
          </div>
          {resetOpen && (
            <form
              onSubmit={reset}
              className="flex flex-wrap items-center gap-3 border-b border-red-500/30 bg-red-500/10 px-6 py-4 text-sm"
            >
              <p className="w-full text-red-100">
                Tous les dons ({donations.length}, {formatEurosPrecise(totalCents)}) seront définitivement supprimés
                et l&apos;écran repartira de 0 €. Tapez <strong>RESET</strong> pour confirmer.
              </p>
              <input
                autoFocus
                value={resetText}
                onChange={(e) => setResetText(e.target.value)}
                placeholder="RESET"
                className="w-40 rounded-lg border border-red-400/40 bg-black/40 px-4 py-2 uppercase outline-none focus:border-red-300"
              />
              <button
                type="submit"
                disabled={busy || !resetConfirmed}
                className="flex items-center gap-2 rounded-lg bg-red-500 px-4 py-2 font-semibold text-white hover:bg-red-400 disabled:opacity-40"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Tout supprimer
              </button>
            </form>
          )}
          {donations.length === 0 ? (
            <p className="px-6 py-10 text-center text-white/50">Aucun don pour le moment.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-white/50">
                  <tr>
                    <th className="px-6 py-3 font-medium">Date</th>
                    <th className="px-6 py-3 font-medium">Donateur</th>
                    <th className="px-6 py-3 font-medium">Source</th>
                    <th className="px-6 py-3 text-right font-medium">Montant</th>
                    <th className="px-6 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {donations.map((d) => (
                    <tr key={d.id} className="border-t border-white/5 hover:bg-white/[0.03]">
                      <td className="whitespace-nowrap px-6 py-3 text-white/70">
                        {new Date(d.created_at).toLocaleString("fr-FR")}
                      </td>
                      <td className="px-6 py-3">{d.donor_name || <span className="text-white/40">Anonyme</span>}</td>
                      <td className="px-6 py-3 text-white/70">{SOURCE_LABEL[d.source] ?? d.source}</td>
                      <td className="px-6 py-3 text-right font-semibold tabular-nums">
                        {formatEurosPrecise(d.amount_cents)}
                      </td>
                      <td className="px-6 py-3 text-right">
                        <button
                          onClick={() => remove(d)}
                          disabled={busy}
                          aria-label="Supprimer"
                          className="rounded-md p-2 text-white/50 hover:bg-red-500/20 hover:text-red-200 disabled:opacity-60"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

/** Liseré signature aux couleurs du logo, en haut de page. */
function BrandRibbon() {
  return (
    <div className="fixed inset-x-0 top-0 h-1 bg-linear-to-r from-brand-teal via-brand-peach to-brand-orange" />
  );
}

/** Emblème de l'ASBL dans un médaillon crème (les silhouettes marine restent lisibles sur fond sombre). */
function BrandMedallion({ className }: { className: string }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-brand-cream shadow-lg shadow-black/30 ring-2 ring-brand-teal/60 ${className}`}
    >
      <Image
        src={BRAND_EMBLEM.src}
        alt={BRAND_NAME}
        width={BRAND_EMBLEM.width}
        height={BRAND_EMBLEM.height}
        quality={90}
        sizes="96px"
        className="h-[74%] w-auto"
      />
    </span>
  );
}
