-- Owner-only reporting queries. Never grant these reads to anonymous participants.
-- QA and pilot records stay separate from the real initial sample.
select round,app_version,questionnaire_version,count(*) as response_count,
       min(created_at) as first_response,max(created_at) as last_response
from public.lure_survey_responses where not is_test
group by round,app_version,questionnaire_version order by round;

with task_rows as (
  select r.round,(t->>'task')::int as task,
         (t->>'elapsedSec')::numeric as seconds,
         (t->>'goalDetected')::boolean as goal_detected,
         (t->>'timedOut')::boolean as timed_out,
         (t->>'attempts')::int as attempts,
         (t->>'hiddenSec')::numeric as hidden_seconds,
         r.answers->>('outcome'||(t->>'task')) as self_report,
         case when r.answers->>('seq'||(t->>'task')) ~ '^[1-7]$'
              then (r.answers->>('seq'||(t->>'task')))::numeric end as seq
  from public.lure_survey_responses r cross join lateral jsonb_array_elements(r.tasks) t
  where not r.is_test
)
select round,task,count(*) as n,
       count(*) filter(where self_report='0') as reported_independent,
       count(*) filter(where self_report='1') as reported_assisted,
       count(*) filter(where self_report='2') as reported_unfinished,
       count(*) filter(where self_report='3') as reported_uncertain,
       count(*) filter(where goal_detected) as detected_goal,
       count(*) filter(where timed_out) as timed_out,
       count(*) filter(where attempts>1) as repeated,
       count(*) filter(where hidden_seconds>0) as switched_away,
       round(avg(seconds),1) as mean_seconds,
       percentile_cont(0.5) within group(order by seconds) as median_seconds,
       count(seq) as seq_n,round(avg(seq),2) as seq_mean
from task_rows group by round,task order by round,task;

select round,count(*) as n,
       count(*) filter(where answers->>'ux1' ~ '^[1-7]$' and answers->>'ux2' ~ '^[1-7]$') as umux_lite_n,
       round(avg(case when answers->>'ux1' ~ '^[1-7]$' and answers->>'ux2' ~ '^[1-7]$'
           then ((answers->>'ux1')::numeric+(answers->>'ux2')::numeric-2)*100/12 end),2) as umux_lite_mean,
       count(*) filter(where answers->>'q3' <> '0') as prior_exposure_or_skipped,
       count(*) filter(where answers->>'originalLength' ~ '^38[.]5(0)?$'
                         and answers->>'originalWeight' ~ '^1[.]2(0)?$') as original_measurement_correct
from public.lure_survey_responses where not is_test group by round order by round;
