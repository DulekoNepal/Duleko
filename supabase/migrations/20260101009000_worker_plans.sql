-- =====================================================================
-- Duleko MVP :: 9000 :: Worker plans replace Duleko's fee
-- =====================================================================
-- Run after 8900.
--
-- December 2026 update list, items 2 and 3. Decided on 2026-12-20:
-- yearly plans for workers REPLACE the 5-4-3% fee on completed jobs.
--
--   plan       price / year   direct calls / year   extras
--   free       Rs 0           5
--   standard   Rs 500         100                   plan badge
--   premium    Rs 1,000       unlimited             badge, listed first,
--                                                   featured on Home
--
-- 1. The fee ends. No new charges, the "fees past due" block on accepting
--    work is gone, and whatever was still unpaid when this runs is
--    waived (fee_charges.waived). Payments already confirmed stay as
--    they are. fee_summary_for() now reports nothing owed, so older
--    Android builds stop asking anyone to pay.
--
-- 2. plan_prices: each plan's price and calls a year - edit the rows in
--    the table editor to change them. worker_plans: one row per paid
--    year (from a confirmed payment, or set by an admin). The plan in
--    force is the row whose dates cover now; with none it's Free, so a
--    plan "reverts to Free" by itself when its year ends.
--
-- 3. plan_payments: the worker pays into one of Duleko's own accounts
--    (payment_methods with no profile_id - the QR admins keep up to
--    date) and sends the payment with a screenshot; an admin confirms
--    it, which starts the plan, or says it never arrived. Admins can
--    also give anyone a plan directly (someone who paid in cash).
--    Paying is only offered on the website: the Android app can't sell
--    plans (Google Play billing isn't open to Nepal, and Play bars
--    sending app users to other payment methods).
--
-- 4. Direct calls. A "direct call" is each different person who taps
--    Call on a worker, once per plan year (contact_calls, 6800). When a
--    worker's calls are used up, new callers stop getting their number
--    (profile_contacts and payment accounts follow can_call_now) and the
--    app shows Request instead; people who already called keep Call.
--    Never counted or limited: calls to someone hiring (offers_work off),
--    from staff, between friends, between the two sides of an accepted
--    job, and mis-taps (outcome 'short').
--    A plan year: a paid plan's own dates; on Free, the last 12 months,
--    but never before plans began ('plans_started_at') or before a paid
--    plan ended.
--
-- 5. Referrals: instead of a free job, the new member and the inviter
--    each get 5 more direct calls ('referral_bonus_calls') in the plan
--    year the referral falls in.
--
-- 6. Premium comes first in search results and skill listings (in
--    "nearest", among workers within 25 km), and search_workers can list
--    only one plan - the featured row on Home.
--
-- 7. Alerts: 'plan' (your plan started, changed, ends in 7 days, ended,
--    or a payment wasn't found) and 'plan_review' (staff: a payment to
--    check). A daily job sends the ending ones.
--
-- Safe to run more than once.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. The fee ends
-- ---------------------------------------------------------------------
drop trigger if exists trg_engagements_charge_fee on public.work_engagements;
drop trigger if exists trg_engagements_fee_block on public.work_engagements;

insert into public.app_settings (key, value) values
  ('fee_ended_on', to_char(public.nepal_today(), 'YYYY-MM-DD'))
on conflict (key) do nothing;

alter table public.fee_charges
  add column if not exists waived integer not null default 0;
alter table public.fee_charges drop constraint if exists fee_charges_waived_check;
alter table public.fee_charges add constraint fee_charges_waived_check
  check (waived >= 0 and waived <= amount);

-- Confirmed payments paid the oldest fees first (5600); whatever they
-- didn't cover is waived.
do $$
declare
  w     record;
  c     record;
  left_ integer;
  cover integer;
begin
  for w in select distinct worker_profile_id as id from public.fee_charges loop
    select coalesce(sum(amount), 0) into left_
      from public.fee_payments
     where worker_profile_id = w.id and status = 'confirmed';
    for c in
      select id, amount from public.fee_charges
       where worker_profile_id = w.id
       order by period, completed_on, created_at, id
    loop
      cover := least(c.amount, left_);
      left_ := left_ - cover;
      update public.fee_charges set waived = c.amount - cover where id = c.id;
    end loop;
  end loop;
end;
$$;

-- fee_summary_for (latest: 7900): charges count only what wasn't waived,
-- and nothing blocks anyone any more.
create or replace function public.fee_summary_for(p_worker uuid)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  today        date := public.nepal_today();
  current_p    text := coalesce(public.bs_period_of(today), '9999-99');
  paid_total   integer;
  awaiting     integer;
  unallocated  integer;
  r            record;
  paid_here    integer;
  left_here    integer;
  due          date;
  state        text;
  periods      jsonb := '[]'::jsonb;
  charged      integer := 0;
  payable_now  integer := 0;
  overdue      integer := 0;
  next_due     date;
  jobs_charged integer;
begin
  select coalesce(sum(amount) filter (where status = 'confirmed'), 0),
         coalesce(sum(amount) filter (where status = 'reported'), 0)
    into paid_total, awaiting
    from public.fee_payments where worker_profile_id = p_worker;
  unallocated := paid_total;

  for r in
    select period, count(*)::integer as jobs, sum(amount - waived)::integer as amount
      from public.fee_charges
     where worker_profile_id = p_worker
     group by period
     order by period
  loop
    paid_here := least(r.amount, unallocated);
    unallocated := unallocated - paid_here;
    left_here := r.amount - paid_here;
    due := public.fee_due_on(r.period);
    state := case
      when left_here = 0 then 'paid'
      when r.period >= current_p then 'open'
      when today > due then 'overdue'
      else 'due' end;

    charged := charged + r.amount;
    if state in ('due', 'overdue') then payable_now := payable_now + left_here; end if;
    if state = 'overdue' then overdue := overdue + left_here; end if;
    if left_here > 0 and (next_due is null or due < next_due) then next_due := due; end if;

    periods := jsonb_build_array(jsonb_build_object(
      'period', r.period, 'jobs', r.jobs, 'amount', r.amount, 'paid', paid_here,
      'left', left_here, 'due_on', due, 'status', state)) || periods;
  end loop;

  select count(*) into jobs_charged from public.fee_charges where worker_profile_id = p_worker and welcome;

  return jsonb_build_object(
    'today', today,
    'current_period', public.bs_period_of(today),
    'periods', periods,
    'charged', charged,
    'paid', paid_total,
    'awaiting', awaiting,
    'balance', greatest(0, charged - paid_total),
    'payable_now', payable_now,
    'overdue', overdue,
    'due_on', next_due,
    'max_payment', greatest(0, charged - paid_total - awaiting),
    'blocked', false,
    'ended', true,
    'welcome_left', greatest(0, public.free_jobs_for(p_worker) - jobs_charged),
    'free_jobs', public.free_jobs_for(p_worker),
    'referral_jobs', public.free_jobs_for(p_worker) - public.fee_welcome_jobs(),
    'rules', public.fee_rules());
end;
$$;

revoke execute on function public.fee_summary_for(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Plans
-- ---------------------------------------------------------------------
create table if not exists public.plan_prices (
  plan           text primary key check (plan in ('free', 'standard', 'premium')),
  -- Rupees a year.
  price          integer not null check (price between 0 and 1000000),
  -- Different people who can call a year; null = unlimited.
  calls_per_year integer check (calls_per_year is null or calls_per_year between 0 and 100000),
  sort_order     integer not null default 0
);

insert into public.plan_prices (plan, price, calls_per_year, sort_order) values
  ('free', 0, 5, 1),
  ('standard', 500, 100, 2),
  ('premium', 1000, null, 3)
on conflict (plan) do nothing;

alter table public.plan_prices enable row level security;
drop policy if exists plan_prices_read on public.plan_prices;
create policy plan_prices_read on public.plan_prices
  for select to anon, authenticated using (true);
grant select on public.plan_prices to anon, authenticated;
revoke insert, update, delete on public.plan_prices from anon, authenticated;

insert into public.app_settings (key, value) values
  ('plans_started_at', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
  ('referral_bonus_calls', '5')
on conflict (key) do nothing;

create or replace function public.plans_started_at()
returns timestamptz language sql stable security definer set search_path = public as $$
  select coalesce(
    (select value::timestamptz from public.app_settings
      where key = 'plans_started_at' and value ~ '^\d{4}-\d{2}-\d{2}'),
    timestamptz '2026-12-20 00:00:00+00');
$$;

create or replace function public.referral_bonus_calls()
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(
    (select value::integer from public.app_settings
      where key = 'referral_bonus_calls' and value ~ '^\d{1,4}$'),
    5);
$$;

-- Payments come first: a plan row points at the payment that bought it.
create table if not exists public.plan_payments (
  id                uuid primary key default gen_random_uuid(),
  profile_id        uuid not null references public.profiles(id) on delete cascade,
  plan              text not null check (plan in ('standard', 'premium')),
  -- The plan's price when it was sent (set by the database).
  amount            integer not null check (amount between 0 and 1000000),
  method            text not null check (method in ('bank', 'esewa', 'khalti', 'cash')),
  paid_to_id        uuid references public.payment_methods(id) on delete set null,
  paid_to_label     text check (paid_to_label is null or char_length(paid_to_label) <= 160),
  transaction_id    text check (transaction_id is null or char_length(transaction_id) <= 60),
  proof_url         text check (proof_url is null or proof_url like 'https://%'),
  note              text check (note is null or char_length(note) <= 300),
  status            text not null default 'reported' check (status in ('reported', 'confirmed', 'rejected')),
  rejection_reason  text check (rejection_reason is null or char_length(rejection_reason) <= 300),
  reviewed_by       uuid references public.profiles(id) on delete set null,
  reviewed_at       timestamptz,
  created_at        timestamptz not null default now()
);

create index if not exists plan_payments_profile_idx on public.plan_payments (profile_id, created_at desc);
create index if not exists plan_payments_reported_idx on public.plan_payments (created_at) where status = 'reported';
-- One payment waiting at a time.
create unique index if not exists plan_payments_one_waiting on public.plan_payments (profile_id) where status = 'reported';

create table if not exists public.worker_plans (
  id               uuid primary key default gen_random_uuid(),
  profile_id       uuid not null references public.profiles(id) on delete cascade,
  plan             text not null check (plan in ('standard', 'premium')),
  starts_at        timestamptz not null default now(),
  ends_at          timestamptz not null,
  source           text not null check (source in ('payment', 'staff')),
  payment_id       uuid references public.plan_payments(id) on delete set null,
  note             text check (note is null or char_length(note) <= 300),
  set_by           uuid references public.profiles(id) on delete set null,
  -- An admin ended it (or switched the plan) before its year was up.
  ended_early_at   timestamptz,
  ending_alert_at  timestamptz,
  ended_alert_at   timestamptz,
  created_at       timestamptz not null default now(),
  constraint worker_plans_dates check (ends_at >= starts_at)
);

create index if not exists worker_plans_profile_idx on public.worker_plans (profile_id, ends_at desc);
create index if not exists worker_plans_ends_idx on public.worker_plans (ends_at);

alter table public.worker_plans enable row level security;
revoke all on public.worker_plans from anon;
revoke insert, update, delete on public.worker_plans from authenticated;
drop policy if exists worker_plans_read on public.worker_plans;
create policy worker_plans_read on public.worker_plans
  for select to authenticated
  using (profile_id = public.current_profile_id() or public.is_staff());

-- The plan row in force now, if any.
create or replace function public.current_plan_row(p uuid)
returns public.worker_plans
language sql stable security definer set search_path = public as $$
  select * from public.worker_plans
   where profile_id = p and starts_at <= now() and ends_at > now()
   order by starts_at desc
   limit 1;
$$;

revoke execute on function public.current_plan_row(uuid) from public, anon, authenticated;

-- 'free', 'standard' or 'premium'. Anyone may ask: the plan shows as a
-- badge, and Premium is listed first.
create or replace function public.plan_of(p uuid)
returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select w.plan from public.worker_plans w
                    where w.profile_id = p and w.starts_at <= now() and w.ends_at > now()
                    order by w.starts_at desc limit 1), 'free');
$$;

grant execute on function public.plan_of(uuid) to anon, authenticated;

-- Where this person's plan year began: a paid plan's start; on Free the
-- last 12 months, but not before plans began or a paid plan ended.
create or replace function public.plan_window_start(p uuid)
returns timestamptz
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select w.starts_at from public.worker_plans w
      where w.profile_id = p and w.starts_at <= now() and w.ends_at > now()
      order by w.starts_at desc limit 1),
    greatest(
      public.plans_started_at(),
      now() - interval '1 year',
      coalesce((select max(w.ends_at) from public.worker_plans w
                 where w.profile_id = p and w.ends_at <= now() and w.ends_at > w.starts_at),
               '-infinity'::timestamptz)));
$$;

revoke execute on function public.plan_window_start(uuid) from public, anon, authenticated;

-- Extra calls from referrals made in this plan year (either side).
create or replace function public.plan_bonus_calls(p uuid)
returns integer
language sql stable security definer set search_path = public as $$
  select public.referral_bonus_calls() * (
    select count(*)::integer from public.referrals r
     where (r.referrer_profile_id = p or r.referred_profile_id = p)
       and r.created_at >= public.plan_window_start(p));
$$;

revoke execute on function public.plan_bonus_calls(uuid) from public, anon, authenticated;

-- This plan year's call allowance with the referral bonus; null = unlimited.
create or replace function public.plan_call_limit(p uuid)
returns integer
language sql stable security definer set search_path = public as $$
  select case when pp.calls_per_year is null then null
              else pp.calls_per_year + public.plan_bonus_calls(p) end
    from public.plan_prices pp
   where pp.plan = public.plan_of(p);
$$;

revoke execute on function public.plan_call_limit(uuid) from public, anon, authenticated;

-- Whether a call counts against the callee's allowance (set by log_call).
alter table public.contact_calls
  add column if not exists counts_for_plan boolean not null default false;

-- Different people whose calls counted this plan year.
create or replace function public.plan_calls_used(p uuid)
returns integer
language sql stable security definer set search_path = public as $$
  select count(distinct c.caller_profile_id)::integer
    from public.contact_calls c
   where c.callee_profile_id = p
     and c.counts_for_plan
     and c.outcome is distinct from 'short'
     and c.created_at >= public.plan_window_start(p);
$$;

revoke execute on function public.plan_calls_used(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Direct calls
-- ---------------------------------------------------------------------
-- Calls that never count against (or wait on) a worker's allowance.
create or replace function public.call_is_exempt(p_caller uuid, p_target uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select p_caller is null or p_target is null or p_caller = p_target
      or exists (select 1 from public.staff_roles s where s.profile_id = p_caller)
      or not coalesce((select p.offers_work from public.profiles p where p.id = p_target), false)
      or exists (
        select 1 from public.friendships f
         where f.status = 'accepted'
           and ((f.requester_profile_id = p_target and f.addressee_profile_id = p_caller)
             or (f.addressee_profile_id = p_target and f.requester_profile_id = p_caller)))
      or exists (
        select 1 from public.work_engagements e
         where e.status in ('accepted', 'confirmed', 'completed')
           and ((e.worker_profile_id = p_target and e.employer_profile_id = p_caller)
             or (e.employer_profile_id = p_target and e.worker_profile_id = p_caller)));
$$;

revoke execute on function public.call_is_exempt(uuid, uuid) from public, anon, authenticated;

-- Whether the allowance lets this caller through: exempt, unlimited,
-- already counted this year, or calls left.
create or replace function public.call_allowance_allows(p_caller uuid, p_target uuid)
returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  cap integer;
begin
  if public.call_is_exempt(p_caller, p_target) then
    return true;
  end if;
  cap := public.plan_call_limit(p_target);
  if cap is null then
    return true;
  end if;
  if exists (
    select 1 from public.contact_calls c
     where c.callee_profile_id = p_target and c.caller_profile_id = p_caller
       and c.counts_for_plan and c.outcome is distinct from 'short'
       and c.created_at >= public.plan_window_start(p_target)) then
    return true;
  end if;
  return public.plan_calls_used(p_target) < cap;
end;
$$;

revoke execute on function public.call_allowance_allows(uuid, uuid) from public, anon, authenticated;

-- can_call (8700) is "may this person call me" - the owner's choice.
-- can_call_now adds the allowance: it decides who gets the number.
create or replace function public.can_call_now(target uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_call(target)
     and (target = public.current_profile_id()
          or public.call_allowance_allows(public.current_profile_id(), target));
$$;

revoke execute on function public.can_call_now(uuid) from public, anon;
grant execute on function public.can_call_now(uuid) to authenticated;

drop policy if exists contacts_read_gated on public.profile_contacts;
create policy contacts_read_gated on public.profile_contacts
  for select to authenticated using (public.can_call_now(profile_id));

-- can_see_payment_methods (latest: 5600): wallet ids are phone numbers,
-- so the allowance applies here too. The other side of an accepted job
-- always sees them.
create or replace function public.can_see_payment_methods(target uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select target is not null and public.current_profile_id() is not null and (
    target = public.current_profile_id()
    or public.can_call_now(target)
    or exists (
      select 1 from public.work_engagements e
      where e.status in ('accepted', 'confirmed', 'completed')
        and ((e.worker_profile_id = target and e.employer_profile_id = public.current_profile_id())
          or (e.employer_profile_id = target and e.worker_profile_id = public.current_profile_id()))
    )
  );
$$;

-- log_call (latest: 6800): the same check (the owner's choice - a caller
-- who got the number a moment before the last call was used up still
-- gets counted), and whether this call counts against the allowance.
create or replace function public.log_call(p_target uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me     uuid := public.current_profile_id();
  recent uuid;
  new_id uuid;
begin
  if me is null then
    raise exception 'You must be signed in' using errcode = 'insufficient_privilege';
  end if;
  if p_target is null or p_target = me or not public.can_call(p_target) then
    raise exception 'CALL_NOT_ALLOWED' using errcode = 'P0001';
  end if;

  -- Tapping Call again a minute later is the same call.
  select id into recent from public.contact_calls
   where caller_profile_id = me and callee_profile_id = p_target
     and outcome is null and created_at > now() - interval '10 minutes'
   order by created_at desc limit 1;
  if recent is not null then
    return recent;
  end if;

  insert into public.contact_calls (caller_profile_id, callee_profile_id, counts_for_plan)
  values (me, p_target, not public.call_is_exempt(me, p_target))
  returning id into new_id;
  return new_id;
end;
$$;

revoke execute on function public.log_call(uuid) from public, anon;
grant execute on function public.log_call(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Paying for a plan
-- ---------------------------------------------------------------------
alter table public.plan_payments enable row level security;
revoke all on public.plan_payments from anon;

drop policy if exists plan_payments_read on public.plan_payments;
create policy plan_payments_read on public.plan_payments
  for select to authenticated
  using (profile_id = public.current_profile_id() or public.is_staff());

drop policy if exists plan_payments_insert_own on public.plan_payments;
create policy plan_payments_insert_own on public.plan_payments
  for insert to authenticated
  with check (profile_id = public.current_profile_id());

-- Only admins confirm or reject.
drop policy if exists plan_payments_review on public.plan_payments;
create policy plan_payments_review on public.plan_payments
  for update to authenticated
  using (public.is_admin_or_above())
  with check (public.is_admin_or_above());

-- Take back a payment sent by mistake, while it still waits.
drop policy if exists plan_payments_withdraw_own on public.plan_payments;
create policy plan_payments_withdraw_own on public.plan_payments
  for delete to authenticated
  using (profile_id = public.current_profile_id() and status = 'reported');

create or replace function public.plan_payments_before_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  account public.payment_methods;
begin
  if tg_op = 'INSERT' then
    new.status := 'reported';
    new.rejection_reason := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.created_at := now();
    new.transaction_id := nullif(trim(coalesce(new.transaction_id, '')), '');
    new.note := nullif(trim(coalesce(new.note, '')), '');
    select price into new.amount from public.plan_prices where plan = new.plan;
    if new.amount is null or new.amount <= 0 then
      raise exception 'PLAN_NOT_FOR_SALE' using errcode = 'P0001';
    end if;

    if new.method = 'cash' then
      new.paid_to_id := null;
      new.paid_to_label := null;
    else
      select * into account from public.payment_methods
       where id = new.paid_to_id and profile_id is null;
      if account.id is null then
        raise exception 'FEE_ACCOUNT_REQUIRED' using errcode = 'P0001';
      end if;
      new.method := account.kind;
      new.paid_to_label := left(
        case account.kind
          when 'bank' then coalesce(account.bank_name, public.bank_name_of(account.bank_code)) || ' · '
                           || coalesce(account.account_number, 'QR') || ' · ' || account.account_name
          else public.bank_name_of(account.kind) || ' · ' || account.wallet_id || ' · ' || account.account_name
        end, 160);
    end if;

    if exists (select 1 from public.plan_payments
                where profile_id = new.profile_id and status = 'reported') then
      raise exception 'PLAN_PAYMENT_WAITING' using errcode = 'P0001';
    end if;
    return new;
  end if;

  -- UPDATE: only an admin's verdict on a payment still waiting.
  if old.status <> 'reported' or new.status not in ('confirmed', 'rejected') then
    raise exception 'This payment has already been checked' using errcode = 'check_violation';
  end if;
  new.profile_id        := old.profile_id;
  new.plan              := old.plan;
  new.amount            := old.amount;
  new.method            := old.method;
  new.paid_to_id        := old.paid_to_id;
  new.paid_to_label     := old.paid_to_label;
  new.transaction_id    := old.transaction_id;
  new.proof_url         := old.proof_url;
  new.note              := old.note;
  new.created_at        := old.created_at;
  new.reviewed_by       := public.current_profile_id();
  new.reviewed_at       := now();
  new.rejection_reason  := case when new.status = 'rejected'
                             then nullif(trim(coalesce(new.rejection_reason, '')), '') end;
  return new;
end;
$$;

drop trigger if exists trg_plan_payments_before_write on public.plan_payments;
create trigger trg_plan_payments_before_write
  before insert or update on public.plan_payments
  for each row execute function public.plan_payments_before_write();

-- Plan names for alert text.
create or replace function public.plan_name(p_plan text, p_lang text)
returns text language sql immutable as $$
  select case
    when p_lang = 'ne' then case p_plan when 'standard' then 'स्ट्यान्डर्ड' when 'premium' then 'प्रिमियम' else 'निःशुल्क' end
    else case p_plan when 'standard' then 'Standard' when 'premium' then 'Premium' else 'Free' end
  end;
$$;

-- Starts a year of `p_plan`. The same plan already running is renewed
-- (the new year starts when the current one ends); a different plan
-- replaces it from now. Returns the new row's id.
create or replace function public.start_worker_plan(
  p_profile uuid,
  p_plan    text,
  p_source  text,
  p_payment uuid default null,
  p_note    text default null,
  p_by      uuid default null
)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  same_end timestamptz;
  new_id   uuid;
begin
  if p_plan not in ('standard', 'premium') then
    raise exception 'Unknown plan %', p_plan using errcode = 'check_violation';
  end if;

  select max(ends_at) into same_end from public.worker_plans
   where profile_id = p_profile and plan = p_plan and ends_at > now() and ends_at > starts_at;

  if same_end is null then
    -- A different plan (or none): whatever runs or waits ends now.
    update public.worker_plans
       set ends_at = greatest(starts_at, now()), ended_early_at = now()
     where profile_id = p_profile and ends_at > now();
    same_end := now();
  end if;

  insert into public.worker_plans (profile_id, plan, starts_at, ends_at, source, payment_id, note, set_by)
  values (p_profile, p_plan, same_end, same_end + interval '1 year', p_source, p_payment,
          nullif(trim(coalesce(p_note, '')), ''), p_by)
  returning id into new_id;
  return new_id;
end;
$$;

revoke execute on function public.start_worker_plan(uuid, text, text, uuid, text, uuid) from public, anon, authenticated;

-- A confirmed payment starts the plan; staff hear about new payments,
-- and the worker hears the verdict.
create or replace function public.plan_payments_after_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  who      text;
  plan_id  uuid;
  ends     timestamptz;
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
    select ends_at into ends from public.worker_plans where id = plan_id;
    insert into public.notifications (profile_id, kind, title_en, title_ne, body_en, body_ne)
    values (new.profile_id, 'plan',
            'Payment confirmed', 'भुक्तानी पुष्टि भयो',
            -- No amounts in members' alerts: they also show in the Android app,
            -- which shows no prices (Play billing rules).
            'Duleko received your payment. Your ' || public.plan_name(new.plan, 'en')
              || ' plan runs for one year. Thank you!',
            'डुलेकोले तपाईंको भुक्तानी पायो। तपाईंको ' || public.plan_name(new.plan, 'ne')
              || ' प्लान एक वर्ष चल्छ। धन्यवाद!');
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

drop trigger if exists trg_plan_payments_after_write on public.plan_payments;
create trigger trg_plan_payments_after_write
  after insert or update of status on public.plan_payments
  for each row execute function public.plan_payments_after_write();

-- ---------------------------------------------------------------------
-- Admins: give someone a plan (they paid in cash, say), or end it
-- ---------------------------------------------------------------------
create or replace function public.staff_set_plan(p_profile uuid, p_plan text, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me     uuid := public.current_profile_id();
  before text;
  ends   timestamptz;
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
    select ends_at into ends from public.worker_plans where id = new_id;
    insert into public.notifications (profile_id, kind, title_en, title_ne, body_en, body_ne)
    values (p_profile, 'plan',
            'Your ' || public.plan_name(p_plan, 'en') || ' plan is on',
            'तपाईंको ' || public.plan_name(p_plan, 'ne') || ' प्लान सुरु भयो',
            'Duleko turned on your ' || public.plan_name(p_plan, 'en') || ' plan. It runs for one year.',
            'डुलेकोले तपाईंको ' || public.plan_name(p_plan, 'ne') || ' प्लान सुरु गर्यो। यो एक वर्ष चल्छ।');
  end if;

  return public.plan_summary_for(p_profile);
end;
$$;

-- ---------------------------------------------------------------------
-- Where a member stands
-- ---------------------------------------------------------------------
create or replace function public.plan_summary_for(p uuid)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  cur   public.worker_plans;
  nxt   public.worker_plans;
  last_ public.worker_plans;
begin
  cur := public.current_plan_row(p);
  select * into nxt from public.worker_plans
   where profile_id = p and starts_at > now() and ends_at > starts_at
   order by starts_at limit 1;
  select * into last_ from public.worker_plans
   where profile_id = p and ends_at <= now() and ends_at > starts_at
   order by ends_at desc limit 1;

  return jsonb_build_object(
    'plan', coalesce(cur.plan, 'free'),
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

revoke execute on function public.staff_set_plan(uuid, text, text) from public, anon;
grant execute on function public.staff_set_plan(uuid, text, text) to authenticated;

-- A member's own plan (no argument), or anyone's for staff.
create or replace function public.plan_account(p_profile uuid default null)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  who uuid := coalesce(p_profile, public.current_profile_id());
begin
  if who is null then
    raise exception 'You must be signed in' using errcode = 'insufficient_privilege';
  end if;
  if who <> public.current_profile_id() and not public.is_staff() then
    raise exception 'Not authorized' using errcode = 'insufficient_privilege';
  end if;
  return public.plan_summary_for(who);
end;
$$;

revoke execute on function public.plan_account(uuid) from public, anon;
grant execute on function public.plan_account(uuid) to authenticated;

-- Staff: how many on each plan, the paid ones, and payments waiting.
create or replace function public.staff_plan_overview()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then
    raise exception 'Not authorized' using errcode = 'insufficient_privilege';
  end if;
  return jsonb_build_object(
    'standard', (select count(distinct profile_id) from public.worker_plans
                  where plan = 'standard' and starts_at <= now() and ends_at > now()),
    'premium', (select count(distinct profile_id) from public.worker_plans
                 where plan = 'premium' and starts_at <= now() and ends_at > now()),
    'waiting', (select count(*) from public.plan_payments where status = 'reported'),
    'received', (select coalesce(sum(amount), 0) from public.plan_payments where status = 'confirmed'),
    'old_fee_payments', (select count(*) from public.fee_payments where status = 'reported'),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
               'profile_id', p.id, 'full_name', p.full_name, 'avatar_url', p.avatar_url,
               'member_no', p.member_no, 'plan', w.plan, 'starts_at', w.starts_at,
               'ends_at', w.ends_at, 'source', w.source)
             order by w.ends_at)
        from public.worker_plans w
        join public.profiles p on p.id = w.profile_id
       where w.starts_at <= now() and w.ends_at > now()), '[]'::jsonb));
end;
$$;

revoke execute on function public.staff_plan_overview() from public, anon;
grant execute on function public.staff_plan_overview() to authenticated;

-- ---------------------------------------------------------------------
-- 7. Alerts
-- ---------------------------------------------------------------------
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in
    ('request','accepted','declined','confirmed','completed','cancelled','review',
     'friend_request','friend_accepted','message','welcome','verified','verify_reminder',
     'announcement','notice','fee_payment','fee_review',
     'job_post','job_offer','job_closed',
     'kyc_review','kyc_result',
     'call_deal',
     'post_moderated',
     'done_check','done_not_yet',
     'referral',
     'deal_dispute',
     'investor_interest',
     'pin_reset', 'pin_reset_review',
     'plan', 'plan_review')) not valid;

-- The alert email opens the right screen (see 5000 for link_path).
create or replace function public.decorate_plan_delivery()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'plan' then
    new.link_path := '/plans';
  elsif new.kind = 'plan_review' then
    new.link_path := '/staff/plans';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notification_deliveries_plan on public.notification_deliveries;
create trigger trg_notification_deliveries_plan
  before insert on public.notification_deliveries
  for each row execute function public.decorate_plan_delivery();

-- Daily: "your plan ends in 7 days", and "your plan ended" - unless the
-- next year is already paid for.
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

select cron.unschedule('plan-reminders')
 where exists (select 1 from cron.job where jobname = 'plan-reminders');
select cron.schedule('plan-reminders', '17 3 * * *', $cron$ select public.send_plan_reminders(); $cron$);

-- ---------------------------------------------------------------------
-- 5. Referrals: calls instead of a free job
-- ---------------------------------------------------------------------
create or replace function public.apply_referral(p_code text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me           uuid := public.current_profile_id();
  me_name      text;
  joined_at    timestamptz;
  clean        text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'));
  inviter_id   uuid;
  inviter_name text;
  bonus        integer := public.referral_bonus_calls();
  bonus_ne     text := translate(public.referral_bonus_calls()::text, '0123456789', '०१२३४५६७८९');
begin
  if me is null then
    raise exception 'You must be signed in' using errcode = 'insufficient_privilege';
  end if;
  select full_name, created_at into me_name, joined_at from public.profiles where id = me;

  if exists (select 1 from public.referrals where referred_profile_id = me) then
    raise exception 'referral_already_used' using errcode = 'check_violation';
  end if;
  if joined_at < now() - interval '7 days' then
    raise exception 'referral_too_late' using errcode = 'check_violation';
  end if;

  select id, full_name into inviter_id, inviter_name from public.profiles where referral_code = clean;
  if inviter_id is null then
    raise exception 'referral_not_found' using errcode = 'no_data_found';
  end if;
  if inviter_id = me then
    raise exception 'referral_own_code' using errcode = 'check_violation';
  end if;

  insert into public.referrals (referred_profile_id, referrer_profile_id, code)
  values (me, inviter_id, clean);

  insert into public.notifications
    (profile_id, kind, title_en, title_ne, body_en, body_ne, actor_name, related_profile_id)
  values
    (inviter_id, 'referral',
     'You earned ' || bonus || ' more calls', 'तपाईंले थप ' || bonus_ne || ' कल पाउनुभयो',
     me_name || ' joined Duleko with your code. You both get ' || bonus || ' more direct calls this plan year.',
     me_name || ' तपाईंको कोडबाट डुलेकोमा जोडिनुभयो। तपाईं दुवैले यो प्लान वर्षमा थप ' || bonus_ne || ' सिधा कल पाउनुभयो।',
     me_name, me),
    (me, 'referral',
     'You earned ' || bonus || ' more calls', 'तपाईंले थप ' || bonus_ne || ' कल पाउनुभयो',
     'You joined with ' || inviter_name || '''s code. You both get ' || bonus || ' more direct calls this plan year.',
     'तपाईं ' || inviter_name || 'को कोडबाट जोडिनुभयो। तपाईं दुवैले यो प्लान वर्षमा थप ' || bonus_ne || ' सिधा कल पाउनुभयो।',
     inviter_name, inviter_id);

  return jsonb_build_object('referrer_name', inviter_name);
end;
$$;

revoke execute on function public.apply_referral(text) from public, anon;
grant execute on function public.apply_referral(text) to authenticated;

-- ---------------------------------------------------------------------
-- 6. search_workers (latest: 8900) + p_plan, plan, Premium first
-- ---------------------------------------------------------------------
drop function if exists public.search_workers(
  text, text, text, text, text, date, boolean, text, integer, integer,
  double precision, double precision, text, text);

create or replace function public.search_workers(
  p_skill        text    default null,
  p_query        text    default null,
  p_province     text    default null,
  p_district     text    default null,
  p_municipality text    default null,
  p_day          date    default null,
  p_available_only boolean default false,
  p_sort         text    default 'relevance',
  p_limit        integer default 30,
  p_offset       integer default 0,
  p_lat          double precision default null,
  p_lng          double precision default null,
  p_near_province text   default null,
  p_near_district text   default null,
  p_plan         text    default null
)
returns table (
  id           uuid,
  full_name    text,
  about        text,
  avatar_url   text,
  province     text,
  district     text,
  municipality text,
  ward         integer,
  locality     text,
  is_available boolean,
  rating       numeric,
  rating_count integer,
  skills       jsonb,
  free_on_day  boolean,
  match_score  integer,
  distance_km  numeric,
  is_verified  boolean,
  staff_role   text,
  skill_verified boolean,
  plan         text
)
language sql stable security definer set search_path = public as $$
  with me as (select public.current_profile_id() as pid),
  base as (
    select p.*,
           public.plan_of(p.id) as plan_now,
           case when me.pid is not null and p_lat is not null and p_lng is not null and pt.lat is not null
                then public.km_between(p_lat, p_lng, pt.lat, pt.lng) end as km,
           ( (case when p_municipality is not null and p.municipality = p_municipality then 100 else 0 end)
           + (case when p_district     is not null and p.district     = p_district     then 50  else 0 end)
           + (case when p_province     is not null and p.province     = p_province     then 20  else 0 end)
           + (case when p.is_available then 10 else 0 end)
           + least(round(p.rating * 2)::int, 10)
           + (case when p_query is not null and trim(p_query) <> '' and exists (
                 select 1 from public.user_skills us join public.skills s on s.id = us.skill_id
                  where us.profile_id = p.id
                    and (s.name_en ilike '%' || p_query || '%' or s.name_ne ilike '%' || p_query || '%'
                         or similarity(s.name_en, p_query) > 0.3 or similarity(s.name_ne, p_query) > 0.3)
               ) then 30 else 0 end)
           ) as score
      from public.profiles p
      cross join me
      left join lateral public.public_point(p.id) pt on true
     where p.id is distinct from me.pid
       and not public.is_profile_suspended(p.id)
       and (p_skill is null or exists (
             select 1 from public.user_skills us
              where us.profile_id = p.id and us.skill_id = p_skill))
       and (p_query is null or trim(p_query) = '' or
            p.full_name ilike '%' || p_query || '%' or
            coalesce(p.about,'') ilike '%' || p_query || '%' or
            coalesce(p.locality,'') ilike '%' || p_query || '%' or
            exists (
              select 1 from public.user_skills us join public.skills s on s.id = us.skill_id
               where us.profile_id = p.id
                 and (s.name_en ilike '%' || p_query || '%' or s.name_ne ilike '%' || p_query || '%'
                      or similarity(s.name_en, p_query) > 0.3 or similarity(s.name_ne, p_query) > 0.3)
            ) or
            exists (
              select 1 from public.user_skills us
               where us.profile_id = p.id and us.custom_label is not null
                 and (us.custom_label ilike '%' || p_query || '%'
                      or similarity(us.custom_label, p_query) > 0.3)
            ))
       and (p_province     is null or p.province     = p_province)
       and (p_district     is null or p.district     = p_district)
       and (p_municipality is null or p.municipality = p_municipality)
       and (not p_available_only or p.is_available)
       and (p_day is null or not exists (
             select 1 from public.availability a
              where a.profile_id = p.id and a.day = p_day and a.status = 'booked'))
       and exists (select 1 from public.user_skills us where us.profile_id = p.id)
       and p.offers_work
  ),
  ranked as (
    select b.*,
           -- Priority listing: Premium first - in "nearest", among people
           -- within 25 km (or with no distance to compare).
           (b.plan_now = 'premium' and (
              p_sort = 'relevance'
              or (p_sort = 'nearest' and (b.km is null or b.km <= 25)))) as priority
      from base b
     where p_plan is null or b.plan_now = p_plan
  )
  select
    b.id, b.full_name, b.about, b.avatar_url,
    b.province, b.district, b.municipality, b.ward, b.locality,
    b.is_available, b.rating, b.rating_count,
    coalesce(
      (select jsonb_agg(jsonb_build_object(
                'id', s.id, 'name_en', s.name_en, 'name_ne', s.name_ne, 'emoji', s.emoji,
                'category', s.category)
              order by s.sort_order)
         from public.user_skills us join public.skills s on s.id = us.skill_id
        where us.profile_id = b.id),
      '[]'::jsonb),
    (p_day is null or not exists (
       select 1 from public.availability a
        where a.profile_id = b.id and a.day = p_day and a.status = 'booked')),
    b.score,
    case when b.km is null then null
         when b.km < 1 then 1::numeric
         else round(b.km::numeric) end,
    exists (select 1 from public.profile_verifications pv where pv.profile_id = b.id),
    (select sr.role from public.staff_roles sr where sr.profile_id = b.id),
    exists (select 1 from public.skill_verifications sv where sv.profile_id = b.id),
    b.plan_now
  from ranked b
  order by
    b.priority desc,
    case when p_sort = 'rating'  then b.rating end desc nulls last,
    case when p_sort = 'newest'  then b.created_at end desc nulls last,
    case when p_sort = 'nearest' then b.km end asc nulls last,
    case when p_sort = 'nearest' then (p_near_district is not null and b.district = p_near_district) end desc nulls last,
    case when p_sort = 'nearest' then (p_near_province is not null and b.province = p_near_province) end desc nulls last,
    case when p_sort = 'nearest' then b.score end desc nulls last,
    case when p_sort = 'relevance' then b.score end desc nulls last,
    b.rating desc, b.rating_count desc, b.created_at desc
  limit greatest(1, least(coalesce(p_limit, 30), 100))
  offset greatest(0, coalesce(p_offset, 0));
$$;

grant execute on function public.search_workers(
  text, text, text, text, text, date, boolean, text, integer, integer,
  double precision, double precision, text, text, text) to anon, authenticated;
