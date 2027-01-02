# Goalkeep KMS (Knowledge Management System)

Goalkeep's past projects, BD opportunities and deliverables, for staff to look up, review and edit. Formerly "Goalkeep catalog". Live at https://knowledge.goalkeep.org (also https://goalkeep-catalog.vercel.app). The Vercel project is `knowledge` (team `team-2955`); the repo keeps the name goalkeep-catalog. Both addresses are on the Supabase Auth redirect list.
It is a single static page on Vercel. It holds no catalog data itself: after Google sign-in it reads everything from the
`knowledge` schema of the Goalkeep WM Supabase project.

## Who can use it

Anyone who signs in with Google using a **goalkeep.net** or **goalkeep.org** account can view and edit.
The rule lives in the database (`knowledge_private.is_editor()`), so the page can't bypass it. Other Google accounts,
email-and-password sign-ins and anonymous visitors see nothing.

## What can be edited

| Projects | Opportunities |
|---|---|
| What we did, About the client | What they needed, What Goalkeep proposed |
| How the project went (all five parts) | How it went (the dated history behind the timeline) |
| Tags: domains, type of work, methods, tools, who it served | Tags: domains, type of work, who it served, geography |
| Deliverables (title, Drive link or web address, file type) | Outputs proposed, proposal files |
| Outcome | |
| Mark as reviewed | Mark as reviewed |

Edits save straight to the database. Every change is written to `knowledge.edit_log` with the field, the old and new
value, who made it and when, and each record's **Edit history** can restore an earlier version. Nothing can be deleted
from the page. If two people edit the same record at once, the second save is refused and the latest version shown,
so nobody overwrites someone else's change without seeing it.

"Mark as reviewed" sets `review_status = 'approved'`; the database stamps `reviewed_by` and `reviewed_at` from the
signed-in account.

## Deliverables and Review list

- **Deliverables** lists every row of `knowledge.deliverable` (planned in WMS or found in project folders) with filters for
  project, type, financial year, phase, delivered, file and domain. Read-only. There are no descriptions yet. `link_origin` says who added each link: `wms` (staff, in the work management system), `drive_index` (Claude, from the project's Drive folder) or `catalog_match` (Claude, matched to an output on the project's catalog page, with `link_note` naming it). Links Claude added show a small AI mark, and the "Link added by" filter picks them out.
- **Review list** (last tab) lists `knowledge.review_item`, grouped into Data security, Drive tidy-up and Catalog accuracy.
  Staff can change only who an item is assigned to, its status (Open, In progress, Done, Won't fix) and a note; every change
  goes to `edit_log`. The tab opens on "Assigned to me", which matches the signed-in email to `knowledge.team_member.email` (goalkeep.net and
  goalkeep.org count as the same address).
- `knowledge.team_member` is the KMS's own directory (name, the name WMS uses, work email, active). It holds no pay or
  contact details; `wms_team_member_id` can link it to `public.team_members` later. `knowledge.project_pm` gives each
  cataloged project's manager, and a trigger assigns new project items to that manager.

## Look

The Goalkeep Data design system: Nunito Sans for text, Nunito for titles, Goalkeep blue for the active tab and main buttons, light and dark themes. The theme button in the top bar cycles auto (follow the device) → light → dark and remembers the choice in the browser. The top bar, theme button included, stays hidden until someone signs in with a Goalkeep account; the sign-in page uses the remembered theme, or follows the device. The Goalkeep mark is in `img/` (`mark-light.png` for light backgrounds, `mark-dark.png` for dark).

## How it's put together

- `index.html` is generated: run `python3 build.py`, which inlines the files named in `/*@include …*/` markers into `src/page.html`. The parts: `page.html` (layout, styles, the catalog views), `hist.js` and
  `hist.css` (project history layout), `parse.js` (opportunity timeline), `edit.js` and `edit.css` (editing),
  `loader.js` (sign-in and data loading).
- Almost everything is read live from the `knowledge` tables. A small read-only snapshot (labels, entity-map links, Slack channel names, PM names, project types, similar projects)
  sits in `knowledge.catalog_snapshot` and is rebuilt when the catalog is re-cataloged.
- `supabase/migrations/` has the database changes for sign-in, access rules, the review stamp and the change log.

## Setup checklist

1. Supabase > Project Settings > Data API: add `knowledge` to **Exposed schemas**.
2. Supabase > Authentication > URL Configuration: add the site's address (and `https://*-team-2955.vercel.app/**` for
   previews) to **Redirect URLs**.
3. Google sign-in is already enabled for the project (shared with the IDS prototype).

## Deploying

Vercel project `goalkeep-catalog` deploys `main` automatically. No build step; no environment variables (the
Supabase URL and publishable key in the page are public by design; access is enforced in the database).

## January 2027 changes

- Deliverables hide the "Goalkeep Internal" project by default (the `gkown` list in the snapshot), which is used only for
  internal time reporting. "Include Goalkeep Internal" brings it back. The type filter follows the order in
  the snapshot's `dtypes` (Design, then Build, then Adopt).
- Project, type and assigned-to filters are lookups (`lookupHtml` / `bindLookup` in `src/tables.js`).
- Review list: project first, a Started column (project start month, newest first), a Year filter (financial years a project
  ran in), and Slack references turned into links wherever a channel and message time are recorded.
- The IDS entity map follows the v3 `ids` schema (38 types in the IDS template's modules). Project records cataloged against
  the v2 types are carried across with `V2_TO_V3` in `src/page.html`.

### How the IDS model was tested (entity map)

The IDS entity map opens with "How we tested this model": the projects Goalkeep delivered and the opportunities that
reached a proposal but didn't go ahead, with the share of their records that sit in a standard type. The opportunity
checks live in `knowledge.opportunity_model_check` (one row per opportunity, or per group of duplicate opportunities) and
`knowledge.opportunity_entity` (one row per kind of record, with the type it sits in now as `ids_type` and how well it fits
as `ids_fit`). Both are read-only in the KMS, with the same access as `project_entity`.

- Each type in the list has two bars: projects (client already had / Goalkeep built / proposed) and opportunities (fits as
  is / fits with extra fields). Pointing at a segment shows its count; each row's accessible name carries the same counts.
  A switch shows projects, opportunities or both.
- The detail panel has Projects and Opportunities tabs. Opportunity records show the organization, year, outcome, how
  well the record fits, and the extra fields it needed.
- "What doesn't fit, and why" lists types added because the checks found them, what was left out on purpose (sales and
  fundraising CRMs, investor portfolios, files and access rules) and the kinds of record with no type yet.
- UI text doesn't mention model versions: for most colleagues this is the first version of the IDS they see.
