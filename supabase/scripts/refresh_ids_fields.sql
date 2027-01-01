-- Re-run after the IDS data model (ids schema) changes, so the KMS entity map's field tables stay current.
-- Adds ids_fields to knowledge.catalog_snapshot: for each ids table, [field, type, required, primary key, foreign-key table, up to 3 samples].
-- Samples come only from the synthetic demo client; personal-data tables and name/contact/ID fields never get samples.
create or replace function pg_temp.ids_fields() returns jsonb language plpgsql as $f$
declare r record; out jsonb := '{}'::jsonb; cols jsonb; col record; samp jsonb; has_client boolean;
begin
  for r in select cl.relname t from pg_class cl join pg_namespace n on n.oid=cl.relnamespace where n.nspname='ids' and cl.relkind='r' order by 1 loop
    cols := '[]'::jsonb;
    select exists(select 1 from information_schema.columns ic where ic.table_schema='ids' and ic.table_name=r.t and ic.column_name='client_id') into has_client;
    for col in select a.attname cn, format_type(a.atttypid,a.atttypmod) typ, a.attnotnull nn,
        exists(select 1 from pg_constraint k where k.conrelid=a.attrelid and k.contype='p' and a.attnum=any(k.conkey)) pk,
        (select fc.relname from pg_constraint k join pg_class fc on fc.oid=k.confrelid where k.conrelid=a.attrelid and k.contype='f' and k.conkey[1]=a.attnum limit 1)::text fk
      from pg_attribute a where a.attrelid=('ids.'||quote_ident(r.t))::regclass and a.attnum>0 and not a.attisdropped order by a.attnum loop
      samp := '[]'::jsonb;
      if r.t <> 'person_pii' and col.cn !~* '(phone|email|mobile|aadhaar|address|pan_|password|token|secret|dob|birth|name)' and not col.pk and col.fk is null
         and col.cn not in ('created_at','updated_at','last_updated_at','created_by','last_updated_by','client_id') and col.typ !~ '^(uuid|jsonb|bytea)' then
        execute format('select coalesce(jsonb_agg(v),''[]'') from (select distinct left(%I::text,40) v from ids.%I where %I is not null and %I::text !~* ''test'' %s limit 3) s',
          col.cn, r.t, col.cn, col.cn, case when has_client then 'and client_id = ''2b683a26-59f3-4c47-b702-4470dbfce416''' else '' end) into samp;
      end if;
      cols := cols || jsonb_build_array(jsonb_build_array(col.cn, col.typ, col.nn, col.pk, col.fk, samp));
    end loop;
    out := out || jsonb_build_object(r.t, cols);
  end loop;
  return out;
end $f$;
create temp table snapnew as select (string_agg(chunk,'' order by seq)::jsonb || jsonb_build_object('ids_fields', pg_temp.ids_fields()))::text t from knowledge.catalog_snapshot;
delete from knowledge.catalog_snapshot;
insert into knowledge.catalog_snapshot(seq,chunk,built_at) select g, substr(t, g*12000+1, 12000), now() from snapnew, generate_series(0,(length(t)-1)/12000) g;
