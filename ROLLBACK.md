# Release and rollback

Three things can be put back separately: the published page, the account data and the data in a visitor's browser.

| Tag | What it is |
|---|---|
| `v1.0.0` | The exact files published before the upgrade, compared by SHA-256 |
| `v2.0.0` | The first professional version, tagged after release |
| `v2.1.0` | Calendar history, moving figures, new Today screen |
| `v2.2.0` | Pain button, competition dates, figures that stop at each phase, start with three answers |

## Go back to version 1

1. Get the files:
   ```bash
   git checkout v1.0.0 -- index.html style.css library.js engine.js app.js
   ```
2. Publish those five files over the live page. Version 1 ignores `store.js` and `backup.js`.
3. Open the app: weeks, logs and results are all there. Pages that are open move to it by themselves.

Version 1 can read and write everything version 2 saved. It ignores the newer fields. It also brings its old faults back, so prefer going back to a later tag when there is one.

What version 1 does not understand:
- **Open test sessions.** It starts a new cycle after a max-out week. Version 2 later offers to finish the open ones.
- **Swapped exercises.** Sets logged again after a swap in version 1 are marked "not confirmed" in version 2, and count only after a tap.
- **Kilos.** Version 1 shows pounds.

## Go back from version 2.2 to 2.1 or 2.0

Same way, with that tag's files. The log, competition dates and pain reports stay stored, but the older version does not act on them by itself:
- The present week was already fitted when the date or the pain was entered, and stays fitted. Later weeks are written without looking at the competition.
- Each session is fitted to the day it is planned on. The older version offers sessions early without looking at the competition.
- Pain or dates entered on two devices at the same time are both kept, but the stored week follows the last one. Open and change something in version 2.2 before going back.
- A session with sets already logged is not rewritten for a competition. The older version lets it go on, so close such a session first.
- Tests that a competition or pain put off are kept as open test sessions.
- A session that was halved or taken out stays so until version 2.2 is back, which then gives the whole one again.

## Go forward again

Publish the files listed in the README. It compares what version 1 wrote with what was confirmed before, repairs what an old copy overwrote, and keeps anything unclear under Settings, Recovered copies.

## Put data back

Settings, Restore a backup. The file is checked completely first, and the present log is kept as a recovered copy. In an emergency, Recovered copies, Put back.

## Before every release

1. `npm test` and `npm run test:browser` pass.
2. Publish to a separate private page, check that the log saves and loads, publish the last good version over it, check again, then the new one.
3. Only then the public page. Tag the commit after it is live.
