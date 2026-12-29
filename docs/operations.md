# Operations

## Put it online

You need a server that runs Docker, a domain, and HTTPS in front (Caddy, nginx, or the host's own proxy).

1. Copy `.env.example` to `.env`. Set `POSTGRES_PASSWORD`, `SITE_URL` (with `https://`), `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
2. Set `TRUST_PROXY=true` only if your proxy sets `X-Forwarded-For` itself. Otherwise visitors could fake their address and get around the rate limits.
3. `docker compose up --build -d`, then open `/api/health`. It answers `{"ok":true}` when the site can reach its database.
4. Sign in at `/account/` and work through **Before you open**. Then remove `ADMIN_PASSWORD` from `.env`.

`SITE_URL` is built into the pages, so rebuild after changing it. Database changes are applied when the site starts.

A new database is empty and closed for orders. `SEED_SAMPLES=true` fills it once with the marked sample menu.

## Card payments (Stripe)

1. Put your secret key in `STRIPE_SECRET_KEY`. Start with a test key.
2. In Stripe, add a webhook to `https://your-address/api/webhooks/stripe` for `checkout.session.completed`, `checkout.session.async_payment_succeeded` and `checkout.session.expired`. Put its signing secret in `STRIPE_WEBHOOK_SECRET`. Set both or neither.
3. Restart, tick **Pay by card online** in Settings, and place a test order with Stripe's test card.
4. Cancel it from the board and check the refund in Stripe. Then switch to live keys and do the same with one small real order.

## Email

Set `SMTP_URL` (`smtps://user:password@host:465`), `MAIL_FROM` and `STAFF_EMAIL`. Without it, orders still work, but customers get no emails and can't reset a password.

## Every day

| To | Go to |
| --- | --- |
| Mark something sold out | Menu, **In stock** |
| Stop taking orders | Settings, untick **Take orders online**, say why |
| Close for a holiday | Settings, **Closed on these dates** |
| Slow down a rush | Settings, raise **Minutes to prepare** or lower **Orders per time** |
| Cancel and refund | Kitchen, tap the order number |

## Back up and restore

Everything is in two volumes: the database and uploaded photos. Copy both daily, off the server.

```sh
docker compose exec -T db pg_dump -U kong -Fc kong > kong-$(date +%F).dump
docker compose cp site:/data/media ./media-backup
```

To restore into an empty database: `docker compose exec -T db pg_restore -U kong -d kong --clean --if-exists < kong-DATE.dump`. Try a restore before you need one.

## Update and roll back

`git pull && docker compose up --build -d`. To go back, check out the earlier commit and run the same command. Database changes are not undone by that, so make a backup before updating.

## Watch it

Point an uptime monitor at `/api/health`. Logs are one JSON object per line (`docker compose logs site`); `"level":"error"` lines carry the request number shown to the customer.

## The preview and the pipeline

`.github/workflows/site.yml` runs on every push. Lint, types, API tests (twice: embedded and real Postgres), four browser suites and a Docker start run at the same time. The preview is published only from `main` and only if all of them passed, and then its live pages are requested one by one. A failed run leaves the live preview as it was. No secrets are needed.

The pipeline does **not** deploy the ordering server, because no host has been chosen. Once there is one, add a job after `image` that pushes the image and restarts it, with the host's key in GitHub Secrets.
