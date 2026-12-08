# Roadmap

The route of the project, in order: what is done, what is being closed, and
what comes next. `backlog.md` is apart: it holds what was found along the way
and left for the end, and is not part of this route.

## Done

1. Sharing a folder. The admin logs in, uploads folders of photos and hands
   out links, with or without an end. A visitor browses, picks and downloads.
2. Monetized links. A link can show watermarked black and white previews
   with no downloads, with the colour of each photo shown apart.
3. Storefront. A link is a fixed list of photos, set up on a page of its own
   with its cover. The home page shows the links put on it as albums, the
   latest event on top, and an announced event that is still to come. The
   page of a monetized album tells its free samples from its previews.

## Now: closing the storefront

What the storefront still owes before it is closed:

- The owner tries it on UAT.
- The home page and the page of an album were checked by the suites only:
  nobody looked at them in the real app next to the prototype.
- The page of a link was not looked at on a narrow screen.
- The English texts of the admin and of the storefront were written by the
  agent. The owner has not gone over them.
- A browser may keep showing the previous version of the app after a deploy
  until a forced reload. `frontend/nginx.conf.template` does not make
  `index.html` be asked for again on each visit. Not confirmed as the cause.
- A cover whose four photos all fit in one row uses a single tall row
  instead of two. The owner has not said whether that is wanted.
- Revoking a link does not ask first.
- `AGENTS.md` is not in git until the owner has gone over it.

## Next

1. Seeing as the client. From the admin, the admin sees a folder or a link
   the way a visitor would.
2. The page for an address that leads nowhere. The owner has ideas for it,
   to be talked over before anything is drawn.
3. Purchases. It starts when the owner says so, and its shape is settled in
   conversation first. What is known so far:
   - a visitor picks photos of a monetized album and pays for those alone
   - the buyer gets a permanent download link by email
   - bought photos are kept apart, so deleting a photo or a folder never
     breaks what was paid for
   - the admin gets a panel of purchases
   - the payment provider and the prices are still to be chosen
