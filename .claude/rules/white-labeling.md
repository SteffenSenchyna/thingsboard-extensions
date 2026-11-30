---
paths:
  - "white-labeling/**"
  - "scripts/upload-white-label.py"
---

# White-labeling (`yarn upload:white-label`)

ThingsBoard's own side nav as the dashboards' rail: compile
white-labeling/custom-css.scss (from styles/_rail.scss + _theme.scss) and
save it as the tenant's white-labeling Custom CSS (also compiles the login
page's, white-labeling/login-css.scss → target/white-labeling/login.css: the
system's login white-labeling, saved by its administrator; both share the
corners, white-labeling/_shapes.scss; ThingsBoard's own loading spinners are
the logo spinner once a dashboard has marked the user's theme (before it, a
plain dark page) — its still parts a mask, its arc drawn and animated by each
spinner, so each starts from the beginning — from logo-spinner.svg:
white-labeling/make-spinner-mask.py → _spinner.scss, again after it changes).

The canvas is also ThingsBoard's own loading pages' (`theme.$canvas-light` /
`$canvas-dark` in `white-labeling/custom-css.scss`); the colours, the rail's
look and ThingsBoard's loaders over the dashboard (`$page-covers`) are in
`ui/colours-and-status.md`, `ui/frame-and-navigation.md` and `ui/loading.md`.
