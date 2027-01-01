-- Lets the staff function (server side only) read and manage memberships. The app gets no new rights.
grant usage on schema public to service_role;
grant select on businesses to service_role;
grant select, insert, update on memberships to service_role;
