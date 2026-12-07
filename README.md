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
