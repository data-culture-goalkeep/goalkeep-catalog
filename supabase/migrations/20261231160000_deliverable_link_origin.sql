-- Where each deliverable's link came from, so the KMS can show whether a person or Claude added it.
--   wms            : entered by Goalkeep staff in the work management system (output_link)
--   drive_index    : found in the project's Drive folder when deliverables were indexed (Dec 2026)
--   catalog_match  : matched by Claude to an output listed on the project's catalog page (31 Dec 2026)
alter table knowledge.deliverable add column if not exists link_origin text
  check (link_origin in ('wms', 'drive_index', 'catalog_match'));
alter table knowledge.deliverable add column if not exists link_note text;
alter table knowledge.deliverable add column if not exists link_added_at timestamptz;
update knowledge.deliverable set link_origin = 'wms' where link_origin is null and output_link is not null;
update knowledge.deliverable set link_origin = 'drive_index' where link_origin is null and output_link is null and drive_file_id is not null;
