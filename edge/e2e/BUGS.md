# Product bugs found by the e2e suite

Observed while running the Playwright suite against the real local Worker
(Wrangler local D1, schema + seed applied).

## Bug 1: `datetime-local` inputs are interpreted in the browser's local timezone, not UTC

Where: the booking form (`#bkStart` / `#bkEnd` in `edge/src/pages.js`) and the
matching form (`#matchStart` / `#matchEnd`) convert the picked values with
`new Date(value).toISOString()`. The API expects UTC ISO-8601.

Evidence (container TZ = UTC+6): a booking created through the UI with start
`2027-06-10T09:00` and end `2027-06-10T12:00` was stored as
`start_at = 2027-06-10T03:00:00.000Z`, `ends_at = 2027-06-10T06:00:00.000Z`.
The same shift affects `available_from` / `available_to` on resource creation
and the match form's `start_at` / `ends_at`.

Effect: a user in a UTC+6 timezone books a window that starts 6 hours earlier
than what they picked; the stored UTC interval does not match the UI values,
so overlapping checks and availability calendars are computed on the wrong
window. On a UTC machine the values would be correct, so the bug is
timezone-dependent.

## Bug 2: Home search does not apply the query to the /app directory

Where: the public home search form (`#homeSearch`) submits to
`/app?<params>`; the /app page only prefills the Directory form inputs
(`#dirQ`, `#dirCat`, `#dirLoc`) from the query string, but does not re-run the
search: `#dirResults` keeps showing the unfiltered default list until the user
presses Search in the workspace Directory form.

Evidence: searching `projector` on `/` navigates to `/app?q=projector`, the
Directory keyword box contains `projector`, but the directory still lists all
active resources (projector included among others) until Search is pressed.

## Note: account locale was not applied on login (observed early, since fixed)

During the first suite run, logging in as `provider2@resourcebridge.demo`
(seed locale `bn`) left the UI in English (`<html lang="en">`). The e2e test
`logging in as a bn-locale account should apply Bengali to the workspace`
initially failed with `Expected: "bn" / Received: "en"`.
The app has since been updated (`applyLang` in `edge/src/pages.js` now syncs
`lang` from `user.locale`), and that test passes against the current app.
