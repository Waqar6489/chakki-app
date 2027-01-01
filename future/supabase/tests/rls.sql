\set ON_ERROR_STOP on
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'),('00000000-0000-0000-0000-00000000000b'),('00000000-0000-0000-0000-00000000000c');
insert into businesses (id, name) values ('10000000-0000-0000-0000-000000000001','Mill A'),('20000000-0000-0000-0000-000000000002','Mill B');
insert into memberships values ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a','owner'),('20000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000b','owner'),('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000c','operator');
create function expect_fail(q text, label text) returns void language plpgsql as $$ declare n int; begin
  begin execute q; get diagnostics n = row_count; exception when others then raise notice 'PASS %', label; return; end;
  if n = 0 then raise notice 'PASS %', label; else raise exception 'FAIL %', label; end if; end $$;
set role authenticated;
set app.uid = '00000000-0000-0000-0000-00000000000a';
insert into records (business_id, kind, id, data) values ('10000000-0000-0000-0000-000000000001','customers','c1','{"token":1}'),('10000000-0000-0000-0000-000000000001','money','m1','{"type":"payment","paisa":100}');
select expect_fail($$insert into records (business_id,kind,id,data) values ('10000000-0000-0000-0000-000000000001','customers','c2','{"token":1}')$$, 'duplicate token refused');
select expect_fail($$update records set data='{"type":"payment","paisa":1}' where id='m1'$$, 'money cannot be edited');
select expect_fail($$delete from records$$, 'nothing can be deleted');
set app.uid = '00000000-0000-0000-0000-00000000000b';
select case when count(*) = 0 then 'PASS mill B cannot read mill A' else 'FAIL read' end from records;
select expect_fail($$insert into records (business_id,kind,id,data) values ('10000000-0000-0000-0000-000000000001','customers','x','{"token":9}')$$, 'mill B cannot write to mill A');
select expect_fail($$update records set data='{"token":99}' where id='c1'$$, 'mill B cannot change mill A');
set app.uid = '00000000-0000-0000-0000-00000000000c';
select expect_fail($$insert into records (business_id,kind,id,data) values ('10000000-0000-0000-0000-000000000001','money','m2','{"type":"refund","paisa":5}')$$, 'operator cannot refund');
select expect_fail($$insert into records (business_id,kind,id,data) values ('10000000-0000-0000-0000-000000000001','settings','main','{}')$$, 'operator cannot change rates');
select expect_fail($$update memberships set role='manager' where user_id='00000000-0000-0000-0000-00000000000c'$$, 'operator cannot promote himself');
insert into records (business_id, kind, id, data) values ('10000000-0000-0000-0000-000000000001','orders','o1','{}');
select 'PASS operator can add an order';
