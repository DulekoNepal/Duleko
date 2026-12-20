-- =====================================================================
-- Duleko MVP :: 9300 :: Duleko staff are always on Premium
-- =====================================================================
-- Run after 9200.
--
-- Decided on 2026-12-20: Duleko's staff (everyone in staff_roles - today
-- Sanjay, Sunil and Dipendra) are on Premium for good. They never pay,
-- never pick a plan, and nothing moves them to Free.
--
--   plan_of()           'premium' for staff, whatever worker_plans holds.
--                       Everything Premium brings follows from it, as for
--                       any Premium member: unlimited direct calls, the
--                       Premium badge, listed first in search, and the
--                       featured row on Home (while they offer work).
--   plan_summary_for()  says so ('staff_premium': true, no end date); the
--                       Plans page shows "always on" and no buttons.
--   Paying              a staff member can't send a plan payment.
--   Switching           staff_set_plan won't change a staff member's plan.
--   Reminders           no "your plan ends soon" alert for staff.
--
-- Nothing in worker_plans or plan_payments is changed or deleted.
-- Someone whose staff role is taken away goes back to whatever
-- worker_plans says (Free, normally).
--
-- Safe to run more than once.
-- =====================================================================

-- Whether someone (anyone, not just the signed-in member) is staff.
create or replace function public.is_staff_profile(p uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff_roles s where s.profile_id = p);
$$;

revoke execute on function public.is_staff_profile(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- plan_of (latest: 9000): staff first
-- ---------------------------------------------------------------------
create or replace function public.plan_of(p uuid)
returns text
language sql stable security definer set search_path = public as $$
  select case
    when public.is_staff_profile(p) then 'premium'
    else coalesce((select w.plan from public.worker_plans w
                    where w.profile_id = p and w.starts_at <= now() and w.ends_at > now()
                    order by w.starts_at desc limit 1), 'free')
  end;
$$;

grant execute on function public.plan_of(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------
-- plan_summary_for (latest: 9000): staff are Premium with no end date
-- ---------------------------------------------------------------------
create or replace function public.plan_summary_for(p uuid)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  staff boolean := public.is_staff_profile(p);
  cur   public.worker_plans;
  nxt   public.worker_plans;
  last_ public.worker_plans;
begin
  -- Staff have no plan year, renewal or ended plan to show.
  if not staff then
    cur := public.current_plan_row(p);
    select * into nxt from public.worker_plans
     where profile_id = p and starts_at > now() and ends_at > starts_at
     order by starts_at limit 1;
    select * into last_ from public.worker_plans
     where profile_id = p and ends_at <= now() and ends_at > starts_at
     order by ends_at desc limit 1;
  end if;

  return jsonb_build_object(
    'plan', case when staff then 'premium' else coalesce(cur.plan, 'free') end,
    'staff_premium', staff,
    'starts_at', cur.starts_at,
    'ends_at', cur.ends_at,
    'source', cur.source,
    'next', case when nxt.id is null then null
                 else jsonb_build_object('plan', nxt.plan, 'starts_at', nxt.starts_at, 'ends_at', nxt.ends_at) end,
    'last_ended', case when cur.id is not null or last_.id is null then null
                       else jsonb_build_object('plan', last_.plan, 'ended_at', last_.ends_at) end,
    'offers_work', (select offers_work from public.profiles where id = p),
    'window_start', public.plan_window_start(p),
    'calls_limit', public.plan_call_limit(p),
    'calls_bonus', public.plan_bonus_calls(p),
    'calls_used', public.plan_calls_used(p));
end;
$$;

revoke execute on function public.plan_summary_for(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Staff never pay for a plan
-- ---------------------------------------------------------------------
create or replace function public.plan_payments_not_from_staff()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_staff_profile(new.profile_id) then
    raise exception 'STAFF_ALWAYS_PREMIUM' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_plan_payments_not_from_staff on public.plan_payments;
create trigger trg_plan_payments_not_from_staff
  before insert on public.plan_payments
  for each row execute function public.plan_payments_not_from_staff();

-- ---------------------------------------------------------------------
-- staff_set_plan (latest: 9100): copied; a staff member's plan can't be
-- changed
-- ---------------------------------------------------------------------
create or replace function public.staff_set_plan(p_profile uuid, p_plan text, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me     uuid := public.current_profile_id();
  before text;
  new_id uuid;
begin
  if not public.is_admin_or_above() then
    raise exception 'ADMIN_ONLY' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.profiles where id = p_profile) then
    raise exception 'Member not found' using errcode = 'no_data_found';
  end if;
  if public.is_staff_profile(p_profile) then
    raise exception 'STAFF_ALWAYS_PREMIUM' using errcode = 'P0001';
  end if;
  if p_plan not in ('free', 'standard', 'premium') then
    raise exception 'Unknown plan %', p_plan using errcode = 'check_violation';
  end if;
  before := public.plan_of(p_profile);

  if p_plan = 'free' then
    update public.worker_plans
       set ends_at = greatest(starts_at, now()), ended_early_at = now(),
           note = coalesce(nullif(trim(coalesce(p_note, '')), ''), note)
     where profile_id = p_profile and ends_at > now();
    if before <> 'free' then
      insert into public.notifications (profile_id, kind, title_en, title_ne, body_en, body_ne)
      values (p_profile, 'plan',
              'You''re on the Free plan', 'तपाईं निःशुल्क प्लानमा हुनुहुन्छ',
              'Duleko moved you to the Free plan.',
              'डुलेकोले तपाईंलाई निःशुल्क प्लानमा सार्यो।');
    end if;
  else
    new_id := public.start_worker_plan(p_profile, p_plan, 'staff', null, p_note, me);
    perform public.notify_plan_started(new_id, true);
  end if;

  return public.plan_summary_for(p_profile);
end;
$$;

revoke execute on function public.staff_set_plan(uuid, text, text) from public, anon;
grant execute on function public.staff_set_plan(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- send_plan_reminders (latest: 9000): copied; never tells staff their
-- plan is ending (the "has ended" one already skips anyone not on Free)
-- ---------------------------------------------------------------------
create or replace function public.send_plan_reminders()
returns void
language plpgsql security definer set search_path = public as $$
declare
  w record;
begin
  for w in
    select * from public.worker_plans x
     where x.ending_alert_at is null and x.ended_early_at is null
       and x.ends_at > now() and x.ends_at <= now() + interval '7 days'
       and x.ends_at > x.starts_at
       and not public.is_staff_profile(x.profile_id)
       and not exists (select 1 from public.worker_plans y
                        where y.profile_id = x.profile_id and y.id <> x.id
                          and y.starts_at >= x.ends_at - interval '1 minute' and y.ends_at > y.starts_at)
  loop
    insert into public.notifications (profile_id, kind, title_en, title_ne, body_en, body_ne)
    values (w.profile_id, 'plan',
            'Your plan ends soon', 'तपाईंको प्लान चाँडै सकिँदैछ',
            'Your ' || public.plan_name(w.plan, 'en') || ' plan ends within 7 days. After that you''re on the Free plan.',
            'तपाईंको ' || public.plan_name(w.plan, 'ne') || ' प्लान ७ दिनभित्र सकिन्छ। त्यसपछि तपाईं निःशुल्क प्लानमा हुनुहुन्छ।');
    update public.worker_plans set ending_alert_at = now() where id = w.id;
  end loop;

  for w in
    select * from public.worker_plans x
     where x.ended_alert_at is null and x.ended_early_at is null
       and x.ends_at <= now() and x.ends_at > now() - interval '3 days'
       and x.ends_at > x.starts_at
       and public.plan_of(x.profile_id) = 'free'
  loop
    insert into public.notifications (profile_id, kind, title_en, title_ne, body_en, body_ne)
    values (w.profile_id, 'plan',
            'Your plan has ended', 'तपाईंको प्लान सकियो',
            'Your ' || public.plan_name(w.plan, 'en') || ' plan has ended. You''re on the Free plan now.',
            'तपाईंको ' || public.plan_name(w.plan, 'ne') || ' प्लान सकियो। अब तपाईं निःशुल्क प्लानमा हुनुहुन्छ।');
    update public.worker_plans set ended_alert_at = now() where id = w.id;
  end loop;
end;
$$;

revoke execute on function public.send_plan_reminders() from public, anon, authenticated;
