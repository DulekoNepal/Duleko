-- =====================================================================
-- Duleko MVP :: 8800 :: Forgot PIN, end to end
-- =====================================================================
-- Run after 8700. Until now a forgotten 4-digit PIN had no way back:
-- the sign-in screen only offered to email the team, and staff couldn't
-- reset one by SQL (the hash needs PIN_PEPPER, which only the edge
-- function `account-auth` holds). Now there are two ways back:
--
--   A. By email code. An account with a confirmed email (an email or
--      Google account that added a number + PIN) gets a 4-digit code at
--      that email, the same kind as sign-up (8100), and then chooses a
--      new PIN. Also from Settings > Change PIN > "Forgot current PIN?".
--
--   B. Asked of the team, no call needed. A phone-only account fills a
--      short form: name, area, one skill, optionally someone they worked
--      with, and - if the account passed an ID check - a photo of the
--      same ID. The phone that asked keeps a secret key (only its hash
--      is here). Then:
--        1. the account gets an alert: "Someone asked to reset your PIN.
--           Not you? Cancel it in Settings."
--        2. staff compare the answers with the account at /staff/pins
--           and approve or reject;
--        3. approved, it waits 24 hours (none for an account with no
--           jobs, chats, calls or posts - nothing in it to take), so the
--           real owner can still cancel;
--        4. then the phone holding the key chooses the new PIN and is
--           signed in. The key works once and runs out 3 days after
--           approval. Nobody ever reads out or sees a PIN.
--
-- Both ways leave a row in pin_reset_requests, so every reset is on
-- record: who asked, how, who decided, and when it was used.
--
--   pin_reset_requests       one row per reset (email or staff)
--   auth_account_by_phone()  the account behind a number (service only)
--   pin_reset_account_busy() jobs, chats, calls or posts on an account
--   pin_reset_alert()        alerts for a request or a reset (service only)
--   staff_pin_resets()       the staff screen, a page at a time
--   count_pin_resets_waiting()  the count on Profile > Staff
--   decide_pin_reset()       staff approve or reject
--   my_pin_resets()          Settings: open requests on your account
--   cancel_pin_reset()       Settings: "Not me - cancel"
--
-- After running this file, redeploy the function:
--   supabase functions deploy account-auth --no-verify-jwt
--
-- Safe to run more than once.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Email codes can now be for a forgotten PIN too.
-- ---------------------------------------------------------------------
alter table public.auth_email_codes drop constraint if exists auth_email_codes_purpose_check;
alter table public.auth_email_codes add constraint auth_email_codes_purpose_check
  check (purpose in ('signup', 'reset', 'pin_reset'));

-- ---------------------------------------------------------------------
-- Resets. Only the edge function writes new ones; staff and owners act
-- on them through the functions below.
-- ---------------------------------------------------------------------
create table if not exists public.pin_reset_requests (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  phone         text not null check (phone ~ '^9[678][0-9]{8}$'),
  via           text not null check (via in ('email', 'staff')),
  -- HMAC of the key the asking phone keeps. The key itself is never stored.
  key_hash      text not null,
  status        text not null default 'pending'
                check (status in ('pending', 'approved', 'rejected', 'cancelled', 'used')),
  -- The form (via 'staff' only), as typed.
  full_name     text check (full_name is null or char_length(full_name) <= 100),
  area          text check (area is null or char_length(area) <= 100),
  skill         text check (skill is null or char_length(skill) <= 100),
  coworker      text check (coworker is null or char_length(coworker) <= 100),
  -- kyc/pin-reset/<id>.<ext> in the private 'kyc' bucket, which staff can read.
  id_photo_path text,
  lang          text not null default 'en' check (lang in ('en', 'ne')),
  created_at    timestamptz not null default now(),
  decided_by    uuid references public.profiles (id) on delete set null,
  decided_at    timestamptz,
  reject_reason text check (reject_reason in ('details_wrong', 'id_mismatch', 'id_missing', 'suspicious', 'other')),
  -- Approved: the new PIN can be chosen from ready_at until expires_at.
  ready_at      timestamptz,
  expires_at    timestamptz,
  used_at       timestamptz,
  cancelled_at  timestamptz
);

create index if not exists pin_reset_requests_user_idx on public.pin_reset_requests (user_id, created_at desc);
create index if not exists pin_reset_requests_phone_idx on public.pin_reset_requests (phone, created_at desc);
create index if not exists pin_reset_requests_waiting_idx
  on public.pin_reset_requests (created_at) where status = 'pending' and via = 'staff';

-- RLS on with no policies: read and written only through the functions.
alter table public.pin_reset_requests enable row level security;
revoke all on public.pin_reset_requests from anon, authenticated;

-- ---------------------------------------------------------------------
-- Alerts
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
     'pin_reset', 'pin_reset_review')) not valid;

-- The alert email opens the right screen.
create or replace function public.decorate_pin_reset_delivery()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'pin_reset' then
    new.link_path := '/profile?tab=settings';
  elsif new.kind = 'pin_reset_review' then
    new.link_path := '/staff/pins';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notification_deliveries_pin_reset on public.notification_deliveries;
create trigger trg_notification_deliveries_pin_reset
  before insert on public.notification_deliveries
  for each row execute function public.decorate_pin_reset_delivery();

-- ---------------------------------------------------------------------
-- For the edge function only (service role).
-- ---------------------------------------------------------------------

-- The account that signs in with this number: a 4-digit PIN (8100)
-- first, else an old 6-digit phone account (6000).
create or replace function public.auth_account_by_phone(p_phone text)
returns table (id uuid, email text, email_confirmed boolean, has_pin boolean, profile_id uuid, id_checked boolean)
language sql stable security definer set search_path = public as $$
  with wanted as (
    select right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10) as local
  ),
  found as (
    select p.user_id as id, true as has_pin
      from public.account_pins p, wanted w
     where p.phone = w.local
    union all
    select u.id, false
      from auth.users u, wanted w
     where u.phone is not null
       and right(regexp_replace(u.phone, '\D', '', 'g'), 10) = w.local
  ),
  chosen as (
    select f.* from found f, wanted w
     where length(w.local) = 10
     order by f.has_pin desc
     limit 1
  )
  select c.id, u.email, u.email is not null and u.email_confirmed_at is not null, c.has_pin, pr.id,
         exists (select 1 from public.kyc_submissions k where k.profile_id = pr.id and k.status = 'approved')
    from chosen c
    join auth.users u on u.id = c.id
    left join public.profiles pr on pr.user_id = c.id;
$$;

-- Anything on this account worth taking over: a job, a chat, a call or a post.
create or replace function public.pin_reset_account_busy(p_profile uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select p_profile is not null and (
       exists (select 1 from public.work_engagements e
                where e.worker_profile_id = p_profile or e.employer_profile_id = p_profile)
    or exists (select 1 from public.messages m where m.sender_profile_id = p_profile)
    or exists (select 1 from public.contact_calls c
                where c.caller_profile_id = p_profile or c.callee_profile_id = p_profile)
    or exists (select 1 from public.job_posts j where j.employer_profile_id = p_profile)
  );
$$;

-- p_event 'asked': a staff request was sent - warn the owner, tell staff.
-- p_event 'done':  the PIN was reset - tell the owner.
create or replace function public.pin_reset_alert(p_request uuid, p_event text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  r     public.pin_reset_requests;
  v_owner uuid;
begin
  select * into r from public.pin_reset_requests where id = p_request;
  if not found then
    return;
  end if;
  select id into v_owner from public.profiles where user_id = r.user_id;

  if p_event = 'asked' then
    if v_owner is not null then
      insert into public.notifications (profile_id, kind, title_en, title_ne, body_en, body_ne)
      values (v_owner, 'pin_reset',
        'Someone asked to reset your PIN', 'कसैले तपाईंको पिन रिसेट गर्न अनुरोध गर्नुभयो',
        'A request to reset the PIN for ' || r.phone || ' was sent to the Duleko team. If it wasn''t you, open Settings and cancel it.',
        r.phone || ' को पिन रिसेट गर्ने अनुरोध डुलेको टोलीलाई पठाइएको छ। तपाईंले नपठाउनुभएको हो भने सेटिङमा गएर रद्द गर्नुहोस्।');
    end if;
    insert into public.notifications (profile_id, kind, title_en, title_ne, body_en, body_ne, actor_name)
    select s.profile_id, 'pin_reset_review',
           'PIN reset to check', 'जाँच्न बाँकी पिन रिसेट',
           coalesce(r.full_name, '-') || ' asked to reset the PIN for ' || r.phone || '. See it in PIN resets.',
           coalesce(r.full_name, '-') || 'ले ' || r.phone || ' को पिन रिसेट गर्न अनुरोध गर्नुभयो। पिन रिसेटमा हेर्नुहोस्।',
           r.full_name
      from public.staff_roles s
     where s.profile_id is distinct from v_owner;
  elsif p_event = 'done' and v_owner is not null then
    insert into public.notifications (profile_id, kind, title_en, title_ne, body_en, body_ne)
    values (v_owner, 'pin_reset',
      'Your PIN was changed', 'तपाईंको पिन बदलियो',
      'The PIN for ' || r.phone || ' was reset'
        || case when r.via = 'email' then ' with a code sent to your email.' else ' after the Duleko team approved it.' end
        || ' If this wasn''t you, contact Duleko right away.',
      r.phone || ' को पिन '
        || case when r.via = 'email' then 'तपाईंको इमेलमा पठाइएको कोडले' else 'डुलेको टोलीले स्वीकृत गरेपछि' end
        || ' रिसेट भयो। यो तपाईंले गर्नुभएको होइन भने तुरुन्तै डुलेकोलाई सम्पर्क गर्नुहोस्।');
  end if;
end;
$$;

revoke execute on function public.auth_account_by_phone(text) from public, anon, authenticated;
revoke execute on function public.pin_reset_account_busy(uuid) from public, anon, authenticated;
revoke execute on function public.pin_reset_alert(uuid, text) from public, anon, authenticated;
grant execute on function public.auth_account_by_phone(text) to service_role;
grant execute on function public.pin_reset_account_busy(uuid) to service_role;
grant execute on function public.pin_reset_alert(uuid, text) to service_role;

-- ---------------------------------------------------------------------
-- staff_pin_resets: the PIN resets screen
-- ---------------------------------------------------------------------
-- p_view 'waiting' (staff requests not decided yet, oldest first) or
-- 'all' (every reset, email ones too, newest first). Each row carries
-- what the account really holds, to compare with the answers.
create or replace function public.staff_pin_resets(
  p_view   text    default 'waiting',
  p_limit  integer default 20,
  p_offset integer default 0
)
returns table (
  id               uuid,
  via              text,
  status           text,
  phone            text,
  full_name        text,
  area             text,
  skill            text,
  coworker         text,
  id_photo_path    text,
  created_at       timestamptz,
  decided_at       timestamptz,
  decided_by_name  text,
  reject_reason    text,
  ready_at         timestamptz,
  expires_at       timestamptz,
  used_at          timestamptz,
  cancelled_at     timestamptz,
  profile_id       uuid,
  profile_name     text,
  avatar_url       text,
  member_no        text,
  district         text,
  municipality     text,
  joined_at        timestamptz,
  skills           text,
  id_checked       boolean,
  kyc_paths        text[],
  jobs_count       bigint,
  last_seen_at     timestamptz,
  wrong_pins       integer,
  requests_30d     bigint,
  busy             boolean,
  total            bigint
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then
    raise exception 'Staff only' using errcode = 'insufficient_privilege';
  end if;
  if p_view not in ('waiting', 'all') then
    raise exception 'Unknown view' using errcode = 'invalid_parameter_value';
  end if;
  return query
    select r.id, r.via, r.status, r.phone, r.full_name, r.area, r.skill, r.coworker, r.id_photo_path,
           r.created_at, r.decided_at, dp.full_name, r.reject_reason,
           r.ready_at, r.expires_at, r.used_at, r.cancelled_at,
           pr.id, pr.full_name, pr.avatar_url, pr.member_no, pr.district, pr.municipality, pr.created_at,
           (select string_agg(s.name_en, ', ' order by s.sort_order)
              from public.user_skills us join public.skills s on s.id = us.skill_id
             where us.profile_id = pr.id),
           kyc.id is not null,
           coalesce(kyc.paths, '{}'::text[]),
           (select count(*) from public.work_engagements e
             where e.worker_profile_id = pr.id or e.employer_profile_id = pr.id),
           ps.last_seen_at,
           coalesce(ap.failed_count, 0),
           (select count(*) from public.pin_reset_requests o
             where o.phone = r.phone and o.created_at > now() - interval '30 days'),
           public.pin_reset_account_busy(pr.id),
           count(*) over ()
      from public.pin_reset_requests r
      left join public.profiles pr on pr.user_id = r.user_id
      left join public.profiles dp on dp.id = r.decided_by
      left join public.presence ps on ps.profile_id = pr.id
      left join public.account_pins ap on ap.user_id = r.user_id
      left join lateral (
        select k.id,
               array_remove(array_agg(d.front_path) || array_agg(d.back_path), null) as paths
          from public.kyc_submissions k
          join public.kyc_documents d on d.submission_id = k.id
         where k.profile_id = pr.id and k.status = 'approved'
         group by k.id, k.reviewed_at
         order by k.reviewed_at desc nulls last
         limit 1
      ) kyc on true
     where p_view = 'all' or (r.via = 'staff' and r.status = 'pending')
     order by
       case when p_view = 'waiting' then r.created_at end asc,
       r.created_at desc
     limit greatest(1, least(coalesce(p_limit, 20), 100))
     offset greatest(0, coalesce(p_offset, 0));
end;
$$;

revoke execute on function public.staff_pin_resets(text, integer, integer) from public, anon;
grant execute on function public.staff_pin_resets(text, integer, integer) to authenticated;

-- How many wait for staff - the count on Profile > Staff.
create or replace function public.count_pin_resets_waiting()
returns integer
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then
    raise exception 'Staff only' using errcode = 'insufficient_privilege';
  end if;
  return (select count(*) from public.pin_reset_requests where via = 'staff' and status = 'pending');
end;
$$;

revoke execute on function public.count_pin_resets_waiting() from public, anon;
grant execute on function public.count_pin_resets_waiting() to authenticated;

-- ---------------------------------------------------------------------
-- decide_pin_reset: staff approve or reject
-- ---------------------------------------------------------------------
create or replace function public.decide_pin_reset(p_id uuid, p_approve boolean, p_reason text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  me    uuid := public.current_profile_id();
  r     public.pin_reset_requests;
  v_owner uuid;
  v_ready timestamptz;
begin
  if not public.is_staff() then
    raise exception 'Staff only' using errcode = 'insufficient_privilege';
  end if;

  select * into r from public.pin_reset_requests where id = p_id for update;
  if not found or r.via <> 'staff' then
    raise exception 'PIN_RESET_GONE' using errcode = 'P0001';
  end if;
  if r.status <> 'pending' then
    raise exception 'PIN_RESET_DECIDED' using errcode = 'P0001';
  end if;

  select id into v_owner from public.profiles where user_id = r.user_id;
  -- Someone else on the team checks a request for a staff member's own account.
  if v_owner is not distinct from me then
    raise exception 'PIN_RESET_OWN' using errcode = 'P0001';
  end if;

  if p_approve then
    v_ready := now() + case when public.pin_reset_account_busy(v_owner) then interval '24 hours' else interval '0' end;
    update public.pin_reset_requests
       set status = 'approved', decided_by = me, decided_at = now(),
           ready_at = v_ready, expires_at = v_ready + interval '3 days'
     where id = p_id;

    if v_owner is not null then
      insert into public.notifications (profile_id, kind, title_en, title_ne, body_en, body_ne)
      values (v_owner, 'pin_reset',
        'PIN reset approved', 'पिन रिसेट स्वीकृत भयो',
        'The Duleko team approved a PIN reset for ' || r.phone || '. If you didn''t ask for it, open Settings and cancel it now.',
        'डुलेको टोलीले ' || r.phone || ' को पिन रिसेट स्वीकृत गर्‍यो। तपाईंले नमाग्नुभएको हो भने अहिले नै सेटिङमा गएर रद्द गर्नुहोस्।');
    end if;
  else
    update public.pin_reset_requests
       set status = 'rejected', decided_by = me, decided_at = now(),
           reject_reason = case when p_reason in ('details_wrong', 'id_mismatch', 'id_missing', 'suspicious')
                                then p_reason else 'other' end
     where id = p_id;
  end if;
end;
$$;

revoke execute on function public.decide_pin_reset(uuid, boolean, text) from public, anon;
grant execute on function public.decide_pin_reset(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------------
-- The owner's side: see open requests on your account, and cancel one.
-- ---------------------------------------------------------------------
create or replace function public.my_pin_resets()
returns table (id uuid, status text, created_at timestamptz, ready_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.id, r.status, r.created_at, r.ready_at
    from public.pin_reset_requests r
   where r.user_id = auth.uid()
     and r.via = 'staff'
     and (r.status = 'pending' or (r.status = 'approved' and r.expires_at > now()))
   order by r.created_at desc;
$$;

revoke execute on function public.my_pin_resets() from public, anon;
grant execute on function public.my_pin_resets() to authenticated;

create or replace function public.cancel_pin_reset(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.pin_reset_requests
     set status = 'cancelled', cancelled_at = now()
   where id = p_id
     and user_id = auth.uid()
     and status in ('pending', 'approved');
  if not found then
    raise exception 'PIN_RESET_GONE' using errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function public.cancel_pin_reset(uuid) from public, anon;
grant execute on function public.cancel_pin_reset(uuid) to authenticated;
