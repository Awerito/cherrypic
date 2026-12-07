# Backlog

- Cache the ZIP of a download. It is built on the fly for every request and
  read again from storage each time.
- Limit failed login attempts. Nothing slows down guessing the admin password.
- Limit downloads per share link. A visitor can download the originals as
  many times as they want.
- Foveated preview stream. The enlarged photo of a protected link arrives as
  a stream in full colour and full resolution only around the pointer, and
  lossy on purpose everywhere else, so no single frame holds the whole photo.
