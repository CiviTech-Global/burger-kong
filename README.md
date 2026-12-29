# BURGER KONG!

**Big burgers. Bigger cravings.** The website, online ordering, kitchen board and administration for a burger-first restaurant.

![A burger wearing Kong's crown next to the BURGER KONG! logo](public/share.jpg)

**Preview:** https://civitech-global.github.io/burger-kong/ (browse and build an order; it can't be placed there, because GitHub Pages has no server)

> The menu, prices, allergens, hours and delivery areas are **samples**, and the food photos are free-licence stand-ins. The site says so to every visitor until the restaurant approves its own. See [Before you open](docs/before-you-open.md).

## Run it

Node 24 or newer. Nothing else: development uses a Postgres that runs inside Node.

```sh
npm install
npm run dev          # http://localhost:3000, with the sample menu
```

To try administration, set an owner first, then sign in at `/account/`:

```sh
SEED_SAMPLES=true ADMIN_EMAIL=you@example.com ADMIN_PASSWORD="at least ten characters" npm run dev
```

## Run it for real

One container and one Postgres, on any host that runs Docker:

```sh
cp .env.example .env         # fill in the passwords and your address
docker compose up --build -d
```

[Operations](docs/operations.md) covers HTTPS, Stripe, email, backups, updates and rolling back.

## What it does

- **Guests** browse, search and filter the menu, build burgers and combos, use codes, choose pickup or delivery and a time, order without an account, follow the order live, cancel until the kitchen accepts, and review after it's done.
- **Members** also earn and spend points, keep favorites, reorder, save addresses and invite friends.
- **Kitchen and desk** get a live board that runs each order one step at a time, and switches for anything that sells out.
- **Managers and owners** change every dish, photo, option, price, combo, promotion, delivery area, opening time and reward, see sales figures, publish reviews and manage staff.

## Check it

| Command | What it checks |
| --- | --- |
| `npm run lint`, `npm run typecheck` | Code |
| `npm test` | Prices, offers, hours, orders, payments, roles and accounts, against a real Postgres engine |
| `npm run build:pages && npm run build && npm run e2e` | Both sites in a browser: whole journeys on desktop and phone, accessibility, layout from 320 to 2560 px, speed and headers |

Every push to `main` runs all of it, builds and starts the Docker image, publishes the preview only if everything passed, and then checks the live pages.

## Find your way

| Where | What |
| --- | --- |
| `src/lib/pricing.ts` | The one place prices are worked out, used by browser and server |
| `src/server` | API, database, payments, email, photos |
| `src/components`, `src/app` | The site; `src/components/admin` is administration |
| `src/content/sample.ts` | The sample menu |
| `studio` | How the logo, photos and packaging were made |
| `docs` | [Architecture](docs/architecture.md), [brand and design](docs/brand.md), [operations](docs/operations.md), [before you open](docs/before-you-open.md) |
