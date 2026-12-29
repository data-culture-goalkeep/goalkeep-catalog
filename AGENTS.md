# Notes for coding agents

- Never put catalog data (project text, opportunity text, names, files) into this repo or the page. Data is read from
  Supabase after sign-in; access rules live in the database.
- Edit the parts in `src/`, then regenerate `index.html`; don't hand-edit `index.html` only.
- Database changes go in `supabase/migrations/` as new files; never edit an applied migration.
- Keep UI text in American spelling. Database table and column names follow Goalkeep's convention (organisation,
  program, enrollment).
- Editable columns are limited by column-level grants. Adding an editable field needs a grant, the `log_edits`
  trigger's field list, and the page.
