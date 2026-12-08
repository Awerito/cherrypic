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
- The page of a link was redone: the head of the latest event of the home
  page on top, then its photos. The owner has not seen it on UAT yet.
- Seeing as the client: the page of a link in the admin has "Open link",
  beside "Copy link", the page a visitor gets in a tab of its own. The
  owner has not seen it on UAT yet.

## Next

1. Purchases, end to end. Its shape is settled in conversation first. Built
   in this order, and handed over only once a visitor can buy from start to
   end:
   - a cart: a visitor picks photos of a monetized album, and pays for those
     alone
   - the pay flow, through Flow (flow.cl). Its sandbox serves local
     development and UAT
   - prices, one setting for the whole site: a price per photo, and a
     discount, as a percentage, on every photo of a purchase of at least a
     number of them. 100 CLP a photo and 10% off from 20 photos to start.
     The admin changes the three. A purchase is of 4 photos at least: Flow
     takes no payment under 350 CLP, so the admin cannot save prices that
     let 4 photos, or the fewest photos that get the discount, come under it
   - email, built once for every message the app will send. The first is
     the buyer's permanent download link
   - bought photos are kept apart, so deleting a photo or a folder never
     breaks what was paid for
   - the admin gets a panel of purchases
2. Narrow screens and phones, for every page. The web comes first: this
   waits until the milestones before it are done. Known so far: about
   1100 px wide, the card of a link page grows taller than its cover, and
   the cover box stretches with nothing under its photos.
3. The page for an address that leads nowhere, last. The owner has ideas
   for it, to be talked over before anything is drawn.
