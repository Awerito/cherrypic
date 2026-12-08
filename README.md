# cherrypic

Personal photo sharing. The admin uploads folders of photos and hands out
links. Whoever opens a link browses the photos, picks the ones they want and
downloads them.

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
