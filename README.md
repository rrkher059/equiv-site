# Seria website

GitHub Pages publishes the root of `main` to https://seria.dev/ via `CNAME`.
There is no build step. Run `python -m http.server 8374 --bind 127.0.0.1` from
this directory and open http://127.0.0.1:8374/. The old `/site/` and
`/site/docs/` addresses redirect to their canonical pages.

## Editing

- `index.html` and `docs/index.html` are the product narrative and technical
  reference. Check both against current pre-alpha limits before updating claims.
- `paths.js` draws the two request paths. The two INSERT links select steps
  2 and 4 (zero-based indices 1 and 3) in the concurrent example in `race.js`.
- The demo illustrates the refund race and the first recorded agent repair
  from December 18, 2026. The concurrent sequence follows the recorded trace.
  The sequential and repaired views illustrate the handlers. No live database
  or product code runs here.
- `seria.svg` is the lockup, `symbol.svg` is the monochrome mark and
  `favicon.svg` is the square avatar. Update `share.png` (1200 × 630) when
  the hero changes. Self-hosted Geist and IBM Plex Mono are under the SIL
  Open Font License. See `fonts/` for the licenses.

## Checks before publishing

Check the home and reference pages at phone, tablet and desktop widths.
Tab through the schedule selector, replay, previous/next and individual
statements. The concurrent run should show two refunds starting at step 4.
The sequential and repaired examples end with one. Verify reduced motion,
links, the contact recipient, assets and browser logs. Run `git diff --check`.
