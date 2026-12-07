# cherrypic

Personal photo sharing. The admin uploads folders of photos and hands out
links. Whoever opens a link browses the photos, picks the ones they want and
downloads them.

## Run locally

Requires Docker with the Compose plugin.

1. Copy `env.example` to `.env` and fill in the empty values. The comments in
   the file give the command that generates each secret.
2. Start the stack:

   ```
   docker compose up --build
   ```

3. Open http://localhost:5173 and log in with the `ADMIN_PASSWORD` from `.env`.

| Service  | Address               | Notes                           |
| -------- | --------------------- | ------------------------------- |
| frontend | http://localhost:5173 | Vite dev server                 |
| backend  | http://localhost:8000 | API reference at `/docs`        |
| garage   | http://localhost:3900 | S3 API, used by the browser too |
| mongo    | not published         | reachable only from the backend |

Edits under `backend/` and `frontend/src/` reload on their own. After changing
`backend/requirements.txt` or `frontend/package.json`, start the stack again
with `--build`.

## Production images

`backend/Dockerfile` and `frontend/Dockerfile` build the two images.

Backend environment:

| Variable             | Meaning                                         |
| -------------------- | ----------------------------------------------- |
| `ADMIN_PASSWORD`     | password of the admin                           |
| `SESSION_SECRET`     | key that signs the session cookie               |
| `MONGO_URL`          | MongoDB connection string                       |
| `S3_ENDPOINT`        | storage address as seen from the backend        |
| `S3_PUBLIC_ENDPOINT` | storage address as seen from the browser        |
| `S3_ACCESS_KEY`      | storage access key                              |
| `S3_SECRET_KEY`      | storage secret key                              |
| `S3_BUCKET`          | bucket that holds the photos                    |
| `APP_ORIGIN`         | origin the frontend is served from, for uploads |

Frontend environment:

| Variable          | Meaning                                     |
| ----------------- | ------------------------------------------- |
| `BACKEND_ADDRESS` | host and port of the backend, `backend:8000` |

Browsers upload to and download from the storage server directly, so
`S3_PUBLIC_ENDPOINT` must be reachable from the internet.
