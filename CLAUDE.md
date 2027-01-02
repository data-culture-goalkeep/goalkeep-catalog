@AGENTS.md

The rules above are shared by every coding agent (Claude, ChatGPT/Codex and others read `AGENTS.md`). Add anything Claude-specific below; keep shared rules in `AGENTS.md`. `README.md` explains how the page is put together.

## Claude-specific

- Before building or changing a screen, load the `ids-ui-builder` skill and follow its principles. To review screens, use `ids-ui-auditor`. Both are Goalkeep's own skills; if they aren't listed in this session, tell the user.
- Connectors used here: GitHub (this repo), Supabase (project "Goalkeep WM", id `tbkozmfbuntttjotpslr`, schema `knowledge`), Vercel (team `team-2955`, project `knowledge`, live at https://knowledge.goalkeep.org). Pushing to `main` deploys production; confirm the deploy is ready afterwards.
- Changes to database access (RLS policies, grants) need the user's explicit go-ahead first.
- `public.team_members` holds personal and bank details. Keep it closed to the KMS; the page reads only `knowledge.team_member`.
- Never copy personal data (names, emails, phone numbers, credentials) into code, tests, commits or chat. Test data is synthetic.
- Take screenshots at 1280 px and 360 px, in light and dark themes, and look at them before saying a change is done. No sideways scrolling on a phone.
