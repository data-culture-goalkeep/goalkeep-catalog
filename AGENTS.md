# Notes for coding agents

- Never put catalog data (project text, opportunity text, names, files) into this repo or the page. Data is read from
  Supabase after sign-in; access rules live in the database.
- Edit the parts in `src/`, then run `python3 build.py` to regenerate `index.html`; never hand-edit `index.html`. Commit both.
- Colors come from the CSS variables at the top of `src/page.html` (Goalkeep Data tokens, light and dark). Don't add raw hex colors elsewhere.
- Database changes go in `supabase/migrations/` as new files; never edit an applied migration.
- Keep UI text in American spelling. Database table and column names follow Goalkeep's convention (organisation,
  program, enrollment).
- Editable columns are limited by column-level grants. Adding an editable field needs a grant, the `log_edits`
  trigger's field list, and the page.
