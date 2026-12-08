# Cagnotte en direct — Stripe + Supabase + Next.js

Écran géant (`/`) qui affiche en temps réel les dons reçus via un Payment Link Stripe, avec page d'administration (`/admin`).

## 1. Créer le projet Supabase et la table

1. Créez un projet sur [supabase.com](https://supabase.com).
2. Ouvrez **SQL Editor**, collez le contenu de [`supabase/schema.sql`](supabase/schema.sql) et cliquez sur **Run**.
3. Dans **Project Settings → API**, récupérez l'URL, la clé `anon` et la clé `service_role`.

## 2. Configurer Stripe et les variables d'environnement

1. Dans Stripe, créez un **Payment Link** (prix « le client choisit le montant » conseillé) et activez la collecte du nom du client.
2. Copiez `.env.example` vers `.env.local` et remplissez toutes les valeurs (`NEXT_PUBLIC_GOAL_AMOUNT` est en euros).

```bash
cp .env.example .env.local
npm install
```

## 3. Tester en local avec `stripe listen`

```bash
npm run dev
# dans un second terminal :
stripe login
stripe listen --forward-to localhost:3000/api/webhook/stripe
```

Copiez le `whsec_...` affiché par `stripe listen` dans `STRIPE_WEBHOOK_SECRET` puis relancez `npm run dev`.
Testez avec `stripe trigger checkout.session.completed`, en payant via le Payment Link avec la carte `4242 4242 4242 4242`, ou avec le bouton « +50 € don test » de `http://localhost:3000/admin`.

## 4. Déployer sur Vercel

1. Poussez le projet sur GitHub puis importez-le sur [vercel.com/new](https://vercel.com/new).
2. Ajoutez **toutes** les variables de `.env.example` dans *Settings → Environment Variables* (les `NEXT_PUBLIC_*` sont intégrées au build : redéployez après les avoir modifiées).
3. Dans Stripe → **Developers → Webhooks**, ajoutez l'endpoint `https://<votre-domaine>.vercel.app/api/webhook/stripe` avec les événements `checkout.session.completed` et `checkout.session.async_payment_succeeded`, puis mettez son secret de signature dans `STRIPE_WEBHOOK_SECRET` et redéployez.
4. Ouvrez `https://<votre-domaine>.vercel.app` en plein écran (F11) sur la TV. Avant l'événement, utilisez **Remettre à zéro** dans `/admin`.
