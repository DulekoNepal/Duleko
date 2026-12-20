-- Run after 9000.
--
-- When a plan starts, the member is told so plainly, with the date it
-- runs until, in their alert list, as a phone alert in the Android app and
-- by email (every 'plan' alert already goes out those ways - see 2500 -
-- and opens /plans).
--
--   A payment is confirmed   "Your Standard plan is on"
--                            "Duleko confirmed your payment. Your Standard
--                             plan runs until 6 Poush 2084. Thank you!"
--   ... for the plan they're already on (a renewal)
--                            "A year added to your Standard plan"
--   An admin turns a plan on "Your Premium plan is on" / "A year added ..."
--
-- 9000 titled the first one "Payment confirmed" with no date. Members'
-- alerts still carry no amounts: they show in the Android app too, which
-- shows no prices (Play billing rules).
--
-- bs_date_text() writes a day as the app does: 6 Poush 2084 / ६ पुस २०८४,
-- from bs_months (2080-2090), or as an AD date outside that.

create or replace function public.bs_date_text(d date, lang text default 'en')
returns text
language sql stable set search_path = public as $$
  select coalesce(
    (select case when lang = 'ne'
              then translate((d - m.starts_on + 1)::text, '0123456789', '०१२३४५६७८९') || ' '
                   || (array['वैशाख','जेठ','असार','साउन','भदौ','असोज','कात्तिक','मंसिर','पुस','माघ','फागुन','चैत'])[right(m.period, 2)::int]
                   || ' ' || translate(left(m.period, 4), '0123456789', '०१२३४५६७८९')
              else (d - m.starts_on + 1)::text || ' '
                   || (array['Baisakh','Jestha','Asar','Shrawan','Bhadra','Ashwin','Kartik','Mangsir','Poush','Magh','Falgun','Chaitra'])[right(m.period, 2)::int]
                   || ' ' || left(m.period, 4)
            end
       from public.bs_months m
      where d between m.starts_on and m.ends_on),
    to_char(d, 'FMDD Mon YYYY'));
$$;

-- The "plan started" alert, shared by a confirmed payment and an admin.
-- A plan row that starts later than now is a renewal: a year added after
-- the current one.
create or replace function public.notify_plan_started(p_plan_id uuid, p_by_staff boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare
  w       public.worker_plans;
  renewal boolean;
  until_en text;
  until_ne text;
  name_en text;
  name_ne text;
begin
  select * into w from public.worker_plans where id = p_plan_id;
  if not found then
    return;
  end if;
  renewal  := w.starts_at > now() + interval '1 minute';
  until_en := public.bs_date_text((w.ends_at at time zone 'Asia/Kathmandu')::date, 'en');
  until_ne := public.bs_date_text((w.ends_at at time zone 'Asia/Kathmandu')::date, 'ne');
  name_en  := public.plan_name(w.plan, 'en');
  name_ne  := public.plan_name(w.plan, 'ne');

  insert into public.notifications (profile_id, kind, title_en, title_ne, body_en, body_ne)
  values (
    w.profile_id, 'plan',
    case when renewal then 'A year added to your ' || name_en || ' plan'
         else 'Your ' || name_en || ' plan is on' end,
    case when renewal then 'तपाईंको ' || name_ne || ' प्लानमा एक वर्ष थपियो'
         else 'तपाईंको ' || name_ne || ' प्लान सुरु भयो' end,
    case
      when p_by_staff and renewal then 'Duleko added a year to your ' || name_en || ' plan. It now runs until ' || until_en || '.'
      when p_by_staff then 'Duleko turned on your ' || name_en || ' plan. It runs until ' || until_en || '.'
      when renewal then 'Duleko confirmed your payment. Your ' || name_en || ' plan now runs until ' || until_en || '. Thank you!'
      else 'Duleko confirmed your payment. Your ' || name_en || ' plan runs until ' || until_en || '. Thank you!'
    end,
    case
      when p_by_staff and renewal then 'डुलेकोले तपाईंको ' || name_ne || ' प्लानमा एक वर्ष थप्यो। अब यो ' || until_ne || ' सम्म चल्छ।'
      when p_by_staff then 'डुलेकोले तपाईंको ' || name_ne || ' प्लान सुरु गर्यो। यो ' || until_ne || ' सम्म चल्छ।'
      when renewal then 'डुलेकोले तपाईंको भुक्तानी पुष्टि गर्यो। तपाईंको ' || name_ne || ' प्लान अब ' || until_ne || ' सम्म चल्छ। धन्यवाद!'
      else 'डुलेकोले तपाईंको भुक्तानी पुष्टि गर्यो। तपाईंको ' || name_ne || ' प्लान ' || until_ne || ' सम्म चल्छ। धन्यवाद!'
    end);
end;
$$;

revoke execute on function public.notify_plan_started(uuid, boolean) from public, anon, authenticated;

-- Copied from 9000; only the confirmed branch changed.
create or replace function public.plan_payments_after_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  who      text;
  plan_id  uuid;
  money_en text := 'Rs ' || to_char(new.amount, 'FM99,99,99,999');
  money_ne text := 'रु ' || translate(to_char(new.amount, 'FM99,99,99,999'), '0123456789', '०१२३४५६७८९');
begin
  if tg_op = 'INSERT' then
    select full_name into who from public.profiles where id = new.profile_id;
    insert into public.notifications (profile_id, kind, title_en, title_ne, body_en, body_ne, actor_name, related_profile_id)
    select s.profile_id, 'plan_review',
           'Plan payment to check', 'जाँच्नुपर्ने प्लान भुक्तानी',
           who || ' paid ' || money_en || ' for ' || public.plan_name(new.plan, 'en')
             || '. Check it arrived, then confirm it.',
           who || 'ले ' || public.plan_name(new.plan, 'ne') || ' प्लानका लागि ' || money_ne
             || ' तिर्नुभयो। पैसा आयो कि जाँचेर पुष्टि गर्नुहोस्।',
           who, new.profile_id
      from public.staff_roles s
     where s.role in ('admin', 'technical_admin')
       and s.profile_id <> new.profile_id;
    return null;
  end if;

  if new.status = 'confirmed' and old.status = 'reported' then
    plan_id := public.start_worker_plan(new.profile_id, new.plan, 'payment', new.id, null, new.reviewed_by);
    perform public.notify_plan_started(plan_id, false);
  elsif new.status = 'rejected' and old.status = 'reported' then
    insert into public.notifications (profile_id, kind, title_en, title_ne, body_en, body_ne)
    values (new.profile_id, 'plan',
            'Payment not found', 'भुक्तानी भेटिएन',
            'Duleko could not find your plan payment.'
              || coalesce(' ' || rtrim(new.rejection_reason, '.।') || '.', ''),
            'डुलेकोले तपाईंको प्लान भुक्तानी भेट्टाउन सकेन।'
              || coalesce(' ' || rtrim(new.rejection_reason, '.।') || '।', ''));
  end if;
  return null;
end;
$$;

-- Copied from 9000; only the alert when a plan is turned on changed.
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

grant execute on function public.staff_set_plan(uuid, text, text) to authenticated;
