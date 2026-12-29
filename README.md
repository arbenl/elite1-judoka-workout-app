# Elite judoka workout app

A phone-first strength and conditioning log for judo. It writes 45 to 60 minute sessions, logs every set, keeps a journal, asks a short weekly check-in and adapts the next week. After each 8 to 12 week cycle it writes the next one from the weakest standards. It also has mobility ladders towards the lotus pose.

**The plans are written by rules and, if the person allows it, eased by Claude. No qualified coach has reviewed them, and they are not medical advice.**

## Files

| File | What it does |
|---|---|
| `index.html`, `style.css` | Page and styling |
| `library.js` | Standards, exercises, mobility levels, safety tables |
| `moves.js` | The moving figures: a skeleton with real joints, seen by a three-quarter camera and drawn as SVG for every picture the screen shows: an athlete of dark glass with a lit edge, a blue jacket and a red belt, and the working muscles in orange. The body was drawn by Gemini |
| `engine.js` | Writes weeks and cycles, limits loads, reads logs. No page or storage code |
| `store.js` | Saves on the device first, then in the person's private account documents |
| `backup.js` | Checks a backup file completely before anything is replaced |
| `app.js` | Screens and actions |
| `tests/` | Tests, a stand-in database, and the untouched version 1 files in `tests/v1` |

There is no build step. The published app is exactly `index.html`, `style.css`, `library.js`, `moves.js`, `engine.js`, `store.js`, `backup.js` and `app.js`.

## Run and test

```bash
npm start
```

```bash
npm test
```

```bash
npm install && npx playwright install chromium && npm run test:browser
```

## Safety rules the engine enforces

- No load passes 97% of what the stored maximum allows for those reps. Olympic lifts stop at 93%.
- A lift without a tested number starts at 60% of a bodyweight estimate, without Olympic lifts or maximal tests.
- A week with less than half of its sets logged is repeated. Max-outs need 60% of the last four weeks, and no pain, high soreness or "too hard".
- Test sessions keep a full rest day between them.
- Sharp pain takes every exercise, drill, run or test that loads the area out of the week. **Pain** in a session or on its card on Today does it at once, for the rest of the week.
- Around a competition: no maximal tests in the last two weeks, half the sets from ten days before with the same weights, easy movement from three days before, no lifting the day before, on the day and the day after. These are cautious defaults, not measured limits.
- Claude can only make a week easier than the rules did, and the result is checked again.

## Few taps, and the standards it is tested against

- **The bar at the bottom of a session** shows the next round, warm-up or result. One tap on Done logs the round as planned and moves on; Undo sits in the rest timer. A session of 33 sets takes about 20 taps.
- **Nothing takes more than three taps**, from Today or from inside a session, and what is often used at most two. Every press counts, also into a field and on a choice; typing and scrolling do not. The tests hold 22 wishes to their number of taps ("three taps"). Forms with several answers (check-in, adding a competition, restoring a backup) are measured until they are open.
- One sheet per exercise: the last time, the moving figure and the progress line. The field on top of History finds every exercise, every drill and words of the journal.
- `tests/browser.test.js` checks at 320 and 390 px: touch targets of 44 x 44 (Apple), at most five places in the menu (Android), nothing focused hidden behind a bar and no text field that makes a phone zoom in (WCAG 2.2 and iOS), no sideways scrolling, and a layout shift under 0.1 while loading (Web Vitals).

## Data

- The kg | lb button at the top of every page switches with one tap. Weights are stored in pounds, also when kilos are shown, so switching never changes a stored number. Bodyweight is always in kilos, like the weight classes.
- With an account: `data/users/<id>/...`, readable only by that person. `data/users/<id>/lists/rev` holds the last confirmed value of every field, so an edit overwritten by an old device can be put back.
- Without an account: only in that browser. Clearing the browser deletes it, so keep a backup.
- If two devices change the same thing, one version stays and the other is kept under Settings, Recovered copies.
- Claude reads the check-in, log and journal only if the person switched that on. It is off for new profiles.

## History

- Weeks run from Monday to Sunday everywhere.
- The calendar shows training days, streaks and mobility days; a tap opens that day. A tap on the month lists all sessions.
- Minutes run from the first entry (a warm-up tick counts) to Finish, on the same day only, and can be corrected in the session.
- An opened session without a single logged set is listed but not counted as a workout.

## Known limits

- A version 1 page left open on another device can still overwrite an entry. Version 2 notices and repairs it, or keeps both.
- Visitors from outside the owner's organization cannot save to an account.
- The rest timer cannot ring when the phone is locked.

How to release and go back: [ROLLBACK.md](ROLLBACK.md).
