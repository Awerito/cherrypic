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

## Now: purchases, end to end

Handed over only once a visitor can buy from start to end. How it works is
in the README, under Payments.

Done, and paid once in the Flow sandbox from the app, 18 photos:

- the cart: a tick on each photo of a monetized album puts it in the cart,
  in the top bar; its drawer shows the photos, the discount meter and the
  total. Buy asks for an email and sends the buyer to Flow
- the pay flow through Flow, with its sandbox locally and on UAT. One
  purchase is one order, however many times it is asked for
- prices, one setting for the whole site: a price per photo, and a
  discount, as a percentage, on every photo of a purchase of at least a
  number of them. 100 CLP a photo and 10% off from 20 photos to start. A
  purchase is of 4 photos at least: Flow takes no payment under 350 CLP,
  so the backend refuses prices that let 4 photos, or the fewest photos
  that get the discount, come under it
- the ZIP of a purchase is made while the buyer pays, and kept apart once
  paid, so deleting a photo or a folder never breaks what was paid for
- the page of an order, `/orders/<token>`: how the payment stands, followed
  until it settles, and the download once paid. It tells the buyer to keep
  its address
- email, through Gmail with an app password, one function for every
  message the app will send. The buyer gets the link to the page of their
  order once, when the photos can be downloaded. Received by the owner,
  built from a real paid order
- the bar of the admin, ordered by how often each thing is used: the home
  page one click away, the coming event in one line over the folders with
  its form in a dialog, and the prices and log out under a gear. The
  prices open in a dialog that shows what a buyer pays as they are typed

Left, in this order:

- the backend and frontend suites, not run since the title of an order was
  added. The end-to-end suite passes but for one test that fails now and
  then, "the cart buys 4 photos at least": once in three runs of the suite
  it clicked "Pay" and stayed on the page of the link. Run alone ten times,
  it passed every time. Its cause is not known yet
- UAT: Dokploy needs `FLOW_API_URL`, `FLOW_API_KEY`, `FLOW_SECRET_KEY` and
  an `https` `APP_ORIGIN` before the push, or the backend does not start.
  The owner sets them
- the admin gets a panel of purchases

## Now: a link sent in a chat

An address of the site sent by WhatsApp or Instagram shows a picture, a
title and a line of text. What each address shows is in `AGENTS.md`.

Done, and looked at locally on the image that gets deployed:

- the picture of a link, the mosaic of its cover with the logo down its side
- the default picture, with the logo alone
- the tags of each page, put in the page by nginx as it serves it

Left:

- the suites: the tests of the backend for this were written and never run
- the owner sends a link of UAT through WhatsApp and Instagram: only they
  show what their apps do with it

## Now: the style

The colours, the logo and the favicon are in the app. What each colour is
for is in `AGENTS.md`, under Style. The owner has not seen it on UAT yet.

## Next

1. Narrow screens and phones. The public pages fit a phone, looked at 360
   and 390 px wide: the home page, the page of a link with its cart and its
   enlarged photo, and the page of an order. Left:
   - the admin, last, when the owner misses it: its bar runs over the logo
     and its table of purchases is cut
   - about 1100 px wide, the card of a link page grows taller than its
     cover, and the cover box stretches with nothing under its photos
   - the announcement of a coming event was not looked at on a phone
2. The page for an address that leads nowhere, last. The owner has ideas
   for it, to be talked over before anything is drawn.
