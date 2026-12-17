-- Course usability study WEBV2.0 / Q02. No public table reads or updates.
begin;
create table public.lure_retest_responses (
  id uuid primary key,
  app_version text not null check (app_version = 'WEBV2.0'),
  questionnaire_version text not null check (questionnaire_version = 'Q02'),
  round text not null check (round = 'retest'),
  created_at timestamptz not null default now(),
  client_started_at timestamptz not null,
  consent boolean not null check (consent),
  is_test boolean not null default false,
  answers jsonb not null check (jsonb_typeof(answers) = 'object'),
  tasks jsonb not null check (jsonb_typeof(tasks) = 'array' and jsonb_array_length(tasks) = 4),
  context jsonb not null check (jsonb_typeof(context) = 'object')
);
create index lure_retest_created_idx on public.lure_retest_responses(created_at, id);
alter table public.lure_retest_responses enable row level security;
revoke all on table public.lure_retest_responses from public, anon, authenticated;
grant all on table public.lure_retest_responses to service_role;
comment on table public.lure_retest_responses is 'Q02 V2 new-user follow-up. Independent of WEB24.1 & Q01.';

create schema lure_retest_private;
revoke all on schema lure_retest_private from public;
grant usage on schema lure_retest_private to anon, authenticated, service_role;
create function lure_retest_private.save_q02(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  k text; v jsonb; t jsonb; n integer; max_time integer;
  inserted_id uuid; old public.lure_retest_responses%rowtype;
  required text[] := array['q1','q2','q3','seq1','seq2','seq3','seq4','outcome1','outcome2','outcome3','outcome4','ux1','ux2','q10','q11','q12','q13','q14','q15','visual1','visual2','visual3','visual4','visual5','visual6','q17','q18'];
begin
  if p is null or jsonb_typeof(p) <> 'object' or octet_length(p::text) > 32000
    or p->>'version' is distinct from 'WEBV2.0' or p->>'questionnaire' is distinct from 'Q02'
    or p->>'round' is distinct from 'retest' or p->'consent' is distinct from 'true'::jsonb
    or jsonb_typeof(p->'answers') is distinct from 'object'
    or jsonb_typeof(p->'tasks') is distinct from 'array'
    or jsonb_typeof(p->'context') is distinct from 'object'
    or coalesce(p->>'id','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    or (p->'context')->>'mode' is distinct from 'self-guided' then
    raise exception '问卷格式或版本不正确，请刷新后重试。' using errcode='22023';
  end if;
  if coalesce(p->'answers'->>'q3','') not in ('0','1')
     or p->'context'->>'clientBuild' is distinct from 'WEBV2.0-G05-Q02'
     or p->>'createdAt' is null then
    raise exception '请使用本次复测版本，仅限尚未操作过本项目的新用户。' using errcode='22023';
  end if;
  if not (p->'answers' ?& required) then
    raise exception '答卷缺少必填题，请检查后重试。' using errcode='22023';
  end if;
  for k,v in select * from jsonb_each(p->'answers') loop
    if k ~ '^(seq[1-4]|ux[12])$' then
      if jsonb_typeof(v) <> 'string' or v #>> '{}' !~ '^([1-7]|na)$' then raise exception '七点评价超出范围。' using errcode='22023'; end if;
    elsif k ~ '^visual[1-6]$' then
      if jsonb_typeof(v) <> 'string' or v #>> '{}' !~ '^([1-5]|na)$' then raise exception '五点评价超出范围。' using errcode='22023'; end if;
    elsif k ~ '^outcome[1-4]$' then
      if jsonb_typeof(v) <> 'string' or v #>> '{}' !~ '^[0-3]$' then raise exception '完成情况不正确。' using errcode='22023'; end if;
    elsif k in ('q2','q10','q15','q17') then
      if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) not between 1 and 9 then raise exception '多选题格式不正确。' using errcode='22023'; end if;
      if exists(select 1 from jsonb_array_elements(v) as a where jsonb_typeof(a) <> 'string' or a #>> '{}' !~ '^[0-8]$') then raise exception '多选项不正确。' using errcode='22023'; end if;
      if exists(select 1 from jsonb_array_elements_text(v) a where a::int > case k when 'q2' then 6 when 'q10' then 8 when 'q15' then 6 else 7 end) then raise exception '多选项超出范围。' using errcode='22023'; end if;
    elsif k in ('q1','q3','q11','q12','q13','q14','q18') then
      if jsonb_typeof(v) <> 'string' or v #>> '{}' !~ '^[0-7]$' then raise exception '单选题格式不正确。' using errcode='22023'; end if;
      if (v #>> '{}')::int > (case k when 'q1' then 4 when 'q3' then 4 when 'q11' then 6 when 'q12' then 5 when 'q13' then 5 when 'q14' then 4 else 7 end) then raise exception '单选项超出范围。' using errcode='22023'; end if;
    elsif k in ('q2other','originalLength','originalWeight','q10to15other','q17detail','q18reason','q19') then
      if jsonb_typeof(v) <> 'string' or length(v #>> '{}') > 1500 then raise exception '文字回答过长。' using errcode='22023'; end if;
    else raise exception '答卷包含未知题目。' using errcode='22023';
    end if;
  end loop;
  if jsonb_array_length(p->'tasks') <> 4 or (select count(distinct a->>'task') from jsonb_array_elements(p->'tasks') a) <> 4 then
    raise exception '需要四项不同的试玩任务。' using errcode='22023';
  end if;
  for t in select * from jsonb_array_elements(p->'tasks') loop
    if coalesce(t->>'task','') !~ '^[1-4]$' or t->>'clientBuild' is distinct from 'WEBV2.0-G05-Q02' then
      raise exception '请刷新后使用同一版本完成四项任务。' using errcode='22023';
    end if;
    n := (t->>'task')::integer;
    max_time := case n when 1 then 180 when 2 then 60 when 3 then 90 when 4 then 90 else 0 end;
    if max_time=0 or coalesce((t->>'elapsedSec')::numeric,-1) not between 0 and max_time
      or coalesce((t->>'attempts')::numeric,0) not between 1 and 100
      or coalesce((t->>'hiddenSec')::numeric,-1) not between 0 and max_time+1
      or jsonb_typeof(t->'goalDetected') is distinct from 'boolean'
      or jsonb_typeof(t->'timedOut') is distinct from 'boolean'
      or coalesce(t->>'startedAt','')='' or coalesce(t->>'endedAt','')='' then
      raise exception '任务记录不完整或用时超出范围。' using errcode='22023';
    end if;
  end loop;
  insert into public.lure_retest_responses(id, app_version, questionnaire_version, round, client_started_at, consent, answers, tasks, context)
  values ((p->>'id')::uuid,'WEBV2.0','Q02',p->>'round',(p->>'createdAt')::timestamptz,true,p->'answers',p->'tasks',p->'context')
  on conflict (id) do nothing returning id into inserted_id;
  if inserted_id is null then
    select * into old from public.lure_retest_responses where id=(p->>'id')::uuid;
    if old.answers is distinct from p->'answers' or old.tasks is distinct from p->'tasks' or old.round is distinct from p->>'round' then
      raise exception '这份回执已保存其他内容，不能覆盖原答卷。请联系项目负责人。' using errcode='22023';
    end if;
  end if;
  return jsonb_build_object('ok',true,'receipt',p->>'id','duplicate',inserted_id is null);
end;
$$;
revoke all on function lure_retest_private.save_q02(jsonb) from public;
grant execute on function lure_retest_private.save_q02(jsonb) to anon, authenticated, service_role;
create function public.submit_lure_retest(p jsonb) returns jsonb
language sql security invoker set search_path='' as $body$
  select lure_retest_private.save_q02(p);
$body$;
revoke all on function public.submit_lure_retest(jsonb) from public;
grant execute on function public.submit_lure_retest(jsonb) to anon, authenticated, service_role;
commit;
