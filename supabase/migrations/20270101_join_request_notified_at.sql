-- Apply BEFORE publishing the app that notifies leaders. Only adds a column.
-- Set when the leaders were notified, so each request notifies them once.
alter table public.department_join_requests add column notified_at timestamptz;
