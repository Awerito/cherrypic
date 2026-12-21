# Backlog

Found along the way and left for the end. This is not the route of the
project: that is `roadmap.md`. Nothing here is worked on until the owner
moves it there.

- Cache the ZIP of a download. It is built on the fly for every request and
  read again from storage each time.
- Limit failed login attempts. Nothing slows down guessing the admin password.
- Keep the hash of the admin password in the environment instead of the
  password. Whoever can read the environment of the backend reads the password.
- Limit downloads per share link. A visitor can download the originals as
  many times as they want.
- Foveated preview stream. The enlarged photo of a protected link arrives as
  a stream in full colour and full resolution only around the pointer, and
  lossy on purpose everywhere else, so no single frame holds the whole photo.
  Open problems:
  - The area around the pointer is the real photo. Recording the screen while
    sweeping the pointer collects all of it, with no mark on it.
  - Loss outside the pointer does not protect what is under it, and loss
    under it stops being full quality.
  - The server composes and encodes video per visitor with a photo open, and
    every pointer move waits for a round trip to it.
  - A sharp spot inside a blur shows less of the photo than a whole preview.
- Loupe with a quota, as a cheaper way to let a visitor check sharpness: a
  click fetches a small marked crop at higher resolution, and the backend
  caps how much of each photo a visit can fetch.
- "Tell me when the photos are up" on the announcement of a coming event: a
  visitor leaves an email and gets a message when its album is published.
  Needs sending email, which purchases need too.
- More than one announcement of a coming event at a time.
- A ready-made picture of an announcement for a story on social networks,
  with the link to go with it.
- A photo deleted in the seconds between a purchase being opened and its ZIP
  being made is left out of the ZIP, though it was paid for.
- The admin on a phone. Its bar runs over the logo, its table of purchases
  is cut, and the panel of a folder falls below its photos.
- A home page with no albums and no announcement shows something of its
  own, instead of an empty page.
- The legal side, before a monetized album goes to production with real
  payments: until then production holds free albums only, and payments run
  on the Flow sandbox. What it has to settle:
  - rights over the photos, and of the people in them
  - terms of service, and what a buyer is owed when a payment or a download
    fails
  - which regulations apply to the photos and to the data of a buyer
  - a footer on the public pages, with who to write to and the links to the
    above
- Statistics, beside the purchases of the admin. Record all that can be
  recorded, so that later features rest on what the site shows: visits to
  each link and album, and to the home page, by day; purchases are kept
  already. Questions it should answer:
  - Do buyers take many photos or few?
  - Does an album get more visits while it is the latest event than after
    it is taken off the top?
  - Does announcing an event 5 days before, or the day before, change its
    visits?
  - Does anyone open the home page on their own, without a link handed to
    them? The owner doubts it, even with social networks: the announcement
    may only work if it reaches people, as "Tell me when the photos are up"
    would.
