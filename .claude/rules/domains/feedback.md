---
paths:
  - "src/app/components/shared/feedback/**"
  - "src/app/components/shared/app-build.ts"
  - "install.js"
---

# Feedback

Send feedback: the dialog, screenshots, the user-record outbox and the Feedback rule chain.

## Feedback

The rail's "Send feedback" (`dashboardRailItems`, at the
foot after the theme toggle — `FEEDBACK_RAIL_ID`: `feedbackOf(ctx).show()`) opens
`tb-feedback-dialog [ctx] [notices]` (in every dashboard root; a nested
app's `*ngIf="!host"` — Home's shows): Bug | Idea | Other and the words
(a `tb-ext-confirm-dialog [form]`: its box focused in the tap that opens
it — a phone's keyboard comes up only for that — and on a phone the
dialog at the screen's top, the keyboard under it; on a wider screen
near the dashboard's top, as every confirm dialog),
a bug with a screenshot of the dashboard root behind the dialog (taken
as it opens; on a phone at send time, under "Sending…" — drawing the
page holds a phone's browser, and typing would stall — once its keyboard
is down and the page back at the screen's height (`settled`), its fonts
fetched as the dialog opens, `prepareFonts`, and Send waiting up to 30 s
for it). Every screenshot (`captureScreen`) is kept light: its text fonts'
Latin part alone, the icons' font as its fill axis alone (~0.5 MB, not
the page's ~5.4 MB variable one — Google's `icon_names` cut-down is served
as a download Safari's fetch refuses), nothing past the window's right or
bottom edge copied; drawn again once if the first comes out blank; an SVG
shape's CSS paint written onto it as attributes for the copy
(`paintSvgShapes` — Safari's copy keeps no CSS on SVG shapes: black).
(`captureScreen`, `components/shared/feedback/` — html-to-image, bundled,
its patch keeps scrolled panes' scroll) — made at send time a WebP (else
JPEG) as large as the record's room allows (`encodeShot`: ThingsBoard
refuses a user whose additional info is past ~100 000 characters,
`RECORD_MAX_CHARS`).
The page's address goes without credentials (`safeUrl`: a dashboard opened
from a link keeps the user's sign-in tokens in it).
It travels in the user's own record (`feedbackOutbox`: the item base64 —
the firewall refuses free text that reads like an injection — and the
screenshot), saved and taken out again at once; the **"Feedback" rule
chain** (Root's Entity Updated) takes it out with a JSON path, adds the
sender (`feedbackFrom`, `feedbackEmail`: the user's, not the item's) and
posts it as time series of the tenant's "Feedback" asset — no script node
ever sees it (a screenshot is past a script's 100 000 characters). Home's
Settings › Feedback (`FeedbackStore`, `tb-feedback-settings`,
`tb-feedback-panels`) lists them, with a filters column as Sites'
(`tb-feedback-filters` in `tb-settings-sidebar`: status, type, the app it
was sent from — the item's `app`, `feedbackOf(ctx).show(app)` — and the
sender's product line and market, their scope's `productLineId` /
`marketId`); a status (New / Reviewed / Done) is the
asset's `feedbackReview`; the New ones' count is the badge on Settings ›
Feedback in Home's rail (loaded as Home starts, live on the asset's `feedback`). The item names the build: `install.js` stamps
`yarn build`'s bundle (`appBuild`; the dev bundle: "development").
