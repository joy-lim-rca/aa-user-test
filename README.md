# Living Care Case — remote user test (v6b, paired comparison)

RCA MA Service Design · Group 5 · with the AA. A static, mobile-first site (HTML/CSS/JS, no build step, no analytics, no cookies).
Languages: English, 한국어, 中文 (picked on the first screen; `?lang=ko|zh|en` also works).

## Flow (about 15 minutes)
Language → 5 opening slides → About you (3 questions) → **five functions** → one-line "what would you change" → debrief + Google Form submit.

Each function: **scenario page → Version 1 → question sheet → Version 2 → same question sheet**
One version is A (as-is), the other B (ours). The order is random per participant and per function (`order=AB|BA`).
Participants only ever see "Version 1 / Version 2". The debrief says which one was the redesign.

| # | Function | A (as-is) | B (ours) |
|---|---|---|---|
| F1 | Adaptive reporting | empty text box | prefilled text + "Add more details" + "Continue without details" |
| F2 | Mutual understanding | goes straight to "Your report has been completed!" | "Have we got this right?" summary with the planted error **Row A** (they parked in Row B) |
| F3 | Give waiting back | single ETA 15:10, Done | choose About 1 / 2 / 3 hours |
| F4 | Shared care | plain text message to Alex | "Share your rescue" with contacts |
| F5 | Dual-clock + transparent status | single ETA, changes 15:10→15:40 with no reason | time window, changes with a reason and next update promised |

F5 timing (edit `STORY` at the top of `app.js`): first question after 5 s → time changes 8 s after they answer → changed screen shown 4 s → second question sheet.

## Google Form — 11 questions (short answer; question 10 can be paragraph)
1 Participant ID · timestamp · device · language · 2 Drive frequency · 3 Ever had a car breakdown · 4 Age range · 5 F1 · 6 F2 · 7 F3 · 8 F4 · 9 F5 · 10 One thing to change · 11 Meta

Fields 5–9 look like `order=AB;A:sec=14.2,q1=2,q2=4;B:sec=19.8,q1=2,q2=5,addopen=1`
(A = as-is, B = ours). F2 B adds `fixed,taps,sum`; F3 B adds `slot`; F4 A adds `chars`; F5 has `do1,do2,why,quick` per version.
Field 11: `scn=<scenario opens>;lowered=<sheet lowered>;min=<total minutes>`.

Set-up: run `google-form-setup.gs` in Google Apps Script (creates the Form + a pre-filled link), then paste the link's base URL and the 11 `entry.…` IDs into `form-config.js`.
The pre-filled URL is kept under 1,800 characters (Korean/Chinese free text is limited to 70 characters for that reason). "Copy my answers" is the fallback.

## Flags
`?reset=1` start again · `?debug=1` shows a screen jumper and the Form URL · `?lang=ko|zh|en`

## Deploy (GitHub Pages)
Upload `index.html`, `app.js`, `i18n.js`, `styles.css`, `form-config.js`, `README.md` to the repo root. Bump `?v=N` in `index.html` whenever you change a file so phones don't use the old cache.
