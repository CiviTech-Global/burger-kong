# Architecture

One Next.js app holds the site, the API (Hono, mounted at `/api`) and administration, on one origin. Data lives in Postgres through Drizzle. There is no queue, cache server or separate back end; a single restaurant doesn't need them.

## Two builds from one source

| | Full site | Preview |
| --- | --- | --- |
| Command | `npm run build` | `npm run build:pages` |
| Runs on | Node and Postgres | Any static host (GitHub Pages) |
| Menu comes from | The database, on every visit | `src/content/sample.ts`, when built |
| Ordering, accounts, administration | Yes | No, and it says so |

Files ending in `.server.tsx` exist only in the full site and `.static.tsx` only in the preview. `LIVE` in `src/lib/site.ts` tells components which one they're in.

## Prices

`quote()` in `src/lib/pricing.ts` takes a cart, the menu and the offers, and returns lines, discount, delivery, tax, total and anything wrong. The browser uses it to show the cart. The server runs it again with its own menu when an order is placed, and refuses if the total the customer saw is different. Nothing the browser sends as a price is ever used.

Money is whole cents. An order gets **one** offer: a code, a reward or an automatic deal. If a deal saves more than the code or reward, the deal is used and no points are spent. Combos are left out of promotions unless a promotion says otherwise.

## Placing an order

1. The browser sends the cart, contact details, a time, the total it showed and a random key.
2. The server takes one database lock, so two people can't get the last time slot, code use or points.
3. It prices the cart, checks hours, slot, area, minimum and code limits, and writes the order.
4. Pay in person: the order goes to the kitchen. Pay by card: the order waits as `awaiting_payment` and the customer goes to Stripe's page.
5. The kitchen sees a card order only after Stripe confirms it, by signed webhook or when the customer returns. If payment never comes, the order is cancelled after 35 minutes. If it comes later than that, it is refunded.

The same key sent twice gives the same order, so a double tap or lost connection can't order twice.

Order states move one step at a time: `new`, `accepted`, `preparing`, `ready`, (`on_the_way`), `completed`. Cancelling a card order refunds first, and only cancels if the refund worked.

## Who may do what

| | Kitchen | Order desk | Manager | Owner |
| --- | --- | --- | --- | --- |
| Board, stock switches | Yes | Yes | Yes | Yes |
| Customer details, handing over, cancelling | | Yes | Yes | Yes |
| Menu, promotions, reviews, customers, figures, settings | | | Yes | Yes |
| Staff and the change log | | | | Yes |

The list is in `src/lib/options.ts`; every API route checks it. Hiding a tab in the browser is only a courtesy.

## Security

- Passwords are hashed with scrypt. Sessions are random tokens in an HTTP-only cookie; only their hash is stored.
- Requests from other sites are refused, inputs are checked with Zod, and sign-in, ordering and code guessing are rate limited per address. The limits live in memory, so run one copy of the site, or put a shared limit in front of several.
- Every page has a Content Security Policy with a fresh nonce. Card numbers never touch the site.
- Uploaded photos are decoded and saved again as WebP, which removes hidden data and anything that isn't a picture.
- Order links hold a long random token. They work without signing in, so they are kept out of search engines, logs and referrers.
