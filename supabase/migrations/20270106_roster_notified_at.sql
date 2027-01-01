-- Apply BEFORE publishing the app that tells members about new assignments. Adds a column and an index.
-- Set when the member was notified, so each assignment notifies once.
alter table public.rosters add column notified_at timestamptz;

-- Assignments from before this feature are not news.
update public.rosters set notified_at = now();

create index rosters_waiting_notice on public.rosters (member_id) where notified_at is null;
