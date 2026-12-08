# cherrypic

Personal photo sharing. The admin uploads folders of photos and hands out
links. Whoever opens a link browses the photos, picks the ones they want and
downloads them. On a monetized link they buy the photos instead, through
Flow.

## Run

Requires Docker with the Compose plugin.

1. Copy `env.example` to `.env` and fill in the empty values. The comments in
   the file say how to generate each one.
2. Start everything:

   ```
   docker compose up --build
   ```

3. Open http://localhost:5173 and log in with the `ADMIN_PASSWORD` you set.

The API reference is at http://localhost:8000/docs.

## Payments

Photos of a monetized link are bought through [Flow](https://www.flow.cl),
API 3.0. Local development, the end-to-end suite and UAT use the Flow
sandbox; the backend suite answers in place of Flow and never reaches it.

- Sandbox account: register at https://sandbox.flow.cl, apart from the real
  account, and copy its keys from https://sandbox.flow.cl/app/web/misDatos.php
  into `FLOW_API_KEY` and `FLOW_SECRET_KEY`. Keys of the real account are
  refused by the sandbox with 401 "apiKey not found".
- Sandbox card: `4051885600446623`, CVV `123`, any expiry. At the bank
  step, RUT `11.111.111-1` and password `123`.
- Flow takes no payment under 350 CLP and refuses buyer emails at
  `example.com`.
- How a purchase goes:
  1. The visitor ticks photos into the cart and gives an email.
     `POST /api/s/{token}/orders` opens the payment at Flow, keeps the order,
     and starts the ZIP of the originals in `pending/` while the buyer pays.
  2. Flow sends the buyer back to `/api/orders/{token}/return`, which asks
     Flow how the payment stands and redirects to the page of the order,
     `/orders/{token}`. Flow also tells `/api/flow/confirmation` directly.
  3. Once paid and made, the ZIP is copied to `orders/`, where nothing
     deletes it. The page of the order hands a download address valid for
     one hour, fresh each time it is opened: that page is the buyer's
     permanent link. The buyer is emailed it then, once, from the Gmail
     account of the app.
- Unpaid ZIPs in `pending/` are deleted by a Garage lifecycle rule after a
  day. The backend sets the rule when it starts.
- Locally, Flow cannot reach `/api/flow/confirmation` and emails an
  "integration problem" alert with HTTP code 999 after each payment. The
  order is paid anyway, through the return of the buyer. On UAT, reachable
  from the internet, the alert means the confirmation failed.
- The prices, one setting for the whole site, are at `GET`/`PUT /api/prices`
  for the admin: 100 CLP a photo and 10% off from 20 photos until changed.
  A purchase is of 4 photos at least.

## Deploy

UAT runs on Dokploy and deploys itself on every push to `master`. The
backend upgrades the stored data, and sets the lifecycle rule of unpaid
ZIPs, as it starts, before it serves anything. It does not start while any
of these is missing from its environment:

- `ADMIN_PASSWORD`, `SESSION_SECRET`
- `MONGO_URL`; `MONGO_DB`, `cherrypic` when not given
- `S3_ENDPOINT`, `S3_PUBLIC_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`,
  `S3_BUCKET`
- `APP_ORIGIN`: the public address of the app, with `https://`. Flow
  confirms payments and sends buyers back through it
- `FLOW_API_URL`: `https://sandbox.flow.cl/api` on UAT,
  `https://www.flow.cl/api` in production
- `FLOW_API_KEY`, `FLOW_SECRET_KEY`: of the sandbox account on UAT, of the
  real account in production
- `GMAIL_SENDER_URL`, `GMAIL_APLICATION_PASSWORD`: the Gmail address emails
  are sent from, and an app password of it

## Test

Three suites, each on a database and a bucket of its own, so they run while
the app above is up. All of them, then the apps the end-to-end suite started
are stopped:

```
docker compose run --rm --build tests && pnpm -C frontend test && docker compose run --rm --build e2e; docker compose stop $(docker compose --profile test config --services | grep -- '-e2e-')
```

One at a time:

- Backend, against the real API, Mongo and Garage, one worker per core:
  `docker compose run --rm --build tests`
- Frontend logic: `pnpm -C frontend test`
- End to end, a browser against the images that get deployed, on four apps
  apart: `docker compose run --rm --build e2e`
