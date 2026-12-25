-- =====================================================================
-- Duleko MVP :: 9400 :: Name and age changes are checked by the team
-- =====================================================================
-- Run after 9300. Then redeploy the function (it checks the PIN or
-- password before a request can be sent):
--   supabase functions deploy account-auth --no-verify-jwt
--
-- Until now anyone without an ID check could rename their profile at
-- will, and a verified member had to ask staff to take the badge away
-- first (6600). Now a name or an age changes the way a bank would do it:
--
--   1. Profile > Edit > "Request a change" next to the name (or age).
--      The member types the new one and why, adds a photo of one legal
--      document that shows it (national ID, citizenship, driving licence
--      or passport), and confirms it's them with their PIN or password -
--      or a code sent to their email, for a Google account with neither.
--   2. Staff compare the document with the new value at /staff/changes
--      and approve or reject it with a reason.
--   3. Approved: the profile changes right away and the member gets an
--      alert. A verified badge stays - staff have just seen an ID with
--      the new name on it. Rejected: an alert with the reason; they can
--      send a new request.
--
-- Still free, no request needed:
--   * Spacing and capital letters ("ram  bahadur" -> "Ram Bahadur").
--   * An age given for the first time, and one year more (a birthday).
--   * Anything in a new profile's first 24 hours (a typo at sign-up),
--     unless its ID was checked in that time.
--
--   profile_change_requests        one row per request, kept for the record
--   identity_checks                "it's really me": written only by the
--                                  account-auth function once a PIN,
--                                  password or email code checks out.
--                                  One check sends one request, within
--                                  10 minutes.
--   guard_identity_fields()        the profiles trigger (replaces 6600's)
--   my_sign_in_methods()           which ways this account can confirm
--   request_profile_change()       send a request
--   cancel_profile_change()        the member takes it back
--   staff_profile_changes()        the staff screen, a page at a time
--   count_profile_changes_waiting()  the count on Profile > Staff
--   decide_profile_change()        staff approve or reject
--   account_password_matches()     for the function only
--
-- Safe to run more than once.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Requests
-- ---------------------------------------------------------------------
create table if not exists public.profile_change_requests (
  id             uuid primary key default gen_random_uuid(),
  profile_id     uuid not null references public.profiles (id) on delete cascade,
  field          text not null check (field in ('full_name', 'age')),
  -- As the profile showed it when the request was sent, and as asked.
  old_value      text,
  new_value      text not null check (char_length(new_value) between 1 and 80),
  reason         text not null check (reason in ('typo', 'marriage', 'legal_change', 'out_of_date', 'other')),
  note           text check (note is null or char_length(note) <= 300),
  -- One legal document, the same kinds as an ID check (6300). Photos in
  -- the private 'kyc' bucket, in the member's own folder.
  doc_type       text not null check (doc_type in ('citizenship', 'national_id', 'driving_license', 'passport')),
  front_path     text not null,
  back_path      text,
  confirmed_with text not null check (confirmed_with in ('pin', 'password', 'email_code')),
  status         text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  created_at     timestamptz not null default now(),
  decided_by     uuid references public.profiles (id) on delete set null,
  decided_at     timestamptz,
  reject_reason  text check (reject_reason in ('unclear', 'mismatch', 'not_valid', 'not_allowed', 'other')),
  reject_note    text check (reject_note is null or char_length(reject_note) <= 300),
  cancelled_at   timestamptz
);

create index if not exists profile_change_requests_profile_idx
  on public.profile_change_requests (profile_id, created_at desc);
create index if not exists profile_change_requests_waiting_idx
  on public.profile_change_requests (created_at) where status = 'pending';
-- One open request per field.
create unique index if not exists profile_change_requests_one_open
  on public.profile_change_requests (profile_id, field) where status = 'pending';

-- Members read their own, staff read all. Every change goes through the
-- functions below.
alter table public.profile_change_requests enable row level security;
revoke all on public.profile_change_requests from anon, authenticated;
grant select on public.profile_change_requests to authenticated;

drop policy if exists profile_change_requests_read on public.profile_change_requests;
create policy profile_change_requests_read on public.profile_change_requests
  for select to authenticated
  using (profile_id = public.current_profile_id() or public.is_staff());

-- ---------------------------------------------------------------------
-- "It's really me" - written only by the account-auth function (service
-- role), after it has checked a PIN, password or email code. Wrong
-- passwords are counted here (wrong PINs already are, in account_pins).
-- ---------------------------------------------------------------------
create table if not exists public.identity_checks (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  confirmed_at  timestamptz,
  method        text check (method in ('pin', 'password', 'email_code')),
  failed_count  integer not null default 0,
  locked_until  timestamptz,
  updated_at    timestamptz not null default now()
);

alter table public.identity_checks enable row level security;
revoke all on public.identity_checks from anon, authenticated;

-- ---------------------------------------------------------------------
-- Email codes can now confirm a signed-in member too.
-- ---------------------------------------------------------------------
alter table public.auth_email_codes drop constraint if exists auth_email_codes_purpose_check;
alter table public.auth_email_codes add constraint auth_email_codes_purpose_check
  check (purpose in ('signup', 'reset', 'pin_reset', 'confirm'));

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
     'pin_reset', 'pin_reset_review',
     'plan', 'plan_review',
     'profile_change', 'profile_change_review')) not valid;

-- The alert email opens the right screen (see 5000 for link_path).
create or replace function public.decorate_profile_change_delivery()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'profile_change' then
    new.link_path := '/profile';
  elsif new.kind = 'profile_change_review' then
    new.link_path := '/staff/changes';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notification_deliveries_profile_change on public.notification_deliveries;
create trigger trg_notification_deliveries_profile_change
  before insert on public.notification_deliveries
  for each row execute function public.decorate_profile_change_delivery();

-- ---------------------------------------------------------------------
-- The lock on name and age (replaces 6600's lock_verified_identity)
-- ---------------------------------------------------------------------
-- A change staff approved goes through: decide_profile_change marks the
-- request approved in the same transaction (decided_at = now()) and then
-- writes the new value, so nothing else can borrow the way through.
create or replace function public.guard_identity_fields()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  verified boolean := exists (select 1 from public.profile_verifications where profile_id = new.id);
  -- A new profile can still fix a typo from sign-up, unless its ID was checked.
  fresh    boolean := old.created_at > now() - interval '24 hours' and not verified;
begin
  if lower(regexp_replace(trim(new.full_name), '\s+', ' ', 'g'))
     is distinct from lower(regexp_replace(trim(old.full_name), '\s+', ' ', 'g'))
     and not fresh
     and not exists (
       select 1 from public.profile_change_requests r
        where r.profile_id = new.id and r.field = 'full_name' and r.status = 'approved'
          and r.decided_at = now() and r.new_value = new.full_name
     ) then
    -- Old Android builds know this code from 6600.
    raise exception '%', case when verified then 'NAME_LOCKED_VERIFIED' else 'NAME_CHANGE_NEEDS_REQUEST' end
      using errcode = 'P0001';
  end if;

  if old.age is not null and new.age is distinct from old.age
     and new.age is distinct from old.age + 1
     and not fresh
     and not exists (
       select 1 from public.profile_change_requests r
        where r.profile_id = new.id and r.field = 'age' and r.status = 'approved'
          and r.decided_at = now() and r.new_value = new.age::text
     ) then
    raise exception '%', case when verified then 'AGE_LOCKED_VERIFIED' else 'AGE_CHANGE_NEEDS_REQUEST' end
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_lock_verified_identity on public.profiles;
drop function if exists public.lock_verified_identity();
drop trigger if exists trg_profiles_guard_identity on public.profiles;
create trigger trg_profiles_guard_identity
  before update of full_name, age on public.profiles
  for each row execute function public.guard_identity_fields();

-- ---------------------------------------------------------------------
-- Which ways this account can confirm it's them
-- ---------------------------------------------------------------------
-- pin_length: 4, or 6 for an older phone PIN, or null. password: an email
-- account with a password (Google and phone-only accounts have none they
-- know). email_hint: a confirmed email a code can go to, half hidden.
create or replace function public.my_sign_in_methods()
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'pin_length', (public.my_pin() ->> 'length')::int,
    'password', u.email is not null and coalesce(u.encrypted_password, '') <> '',
    'email_hint', case when u.email is not null and u.email_confirmed_at is not null then
        left(split_part(u.email, '@', 1), 1)
        || repeat('*', greatest(2, least(length(split_part(u.email, '@', 1)) - 1, 6)))
        || '@' || split_part(u.email, '@', 2)
      end
  )
    from auth.users u
   where u.id = auth.uid();
$$;

revoke execute on function public.my_sign_in_methods() from public, anon;
grant execute on function public.my_sign_in_methods() to authenticated;

-- For the edge function only: does this password open this email account?
create or replace function public.account_password_matches(p_user uuid, p_password text)
returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(
    (select u.encrypted_password = extensions.crypt(p_password, u.encrypted_password)
       from auth.users u
      where u.id = p_user and u.email is not null and coalesce(u.encrypted_password, '') <> ''),
    false
  );
$$;

revoke execute on function public.account_password_matches(uuid, text) from public, anon, authenticated;
grant execute on function public.account_password_matches(uuid, text) to service_role;

-- ---------------------------------------------------------------------
-- Reasons, in words, for the alerts
-- ---------------------------------------------------------------------
create or replace function public.profile_change_reject_text(p_code text, p_field text, p_lang text)
returns text
language sql immutable as $$
  select case p_lang
    when 'ne' then case p_code
      when 'unclear'     then 'कागजातको फोटो प्रस्ट पढ्न सकिएन।'
      when 'mismatch'    then case when p_field = 'age' then 'कागजातमा नयाँ उमेर देखिएन।' else 'कागजातमा नयाँ नाम देखिएन।' end
      when 'not_valid'   then 'यो मान्य कानुनी कागजात होइन।'
      when 'not_allowed' then 'यो नाम डुलेकोमा राख्न मिल्दैन। आफ्नो कानुनी नाम मात्र राख्नुहोस्।'
      else null end
    else case p_code
      when 'unclear'     then 'The photo of the document was hard to read.'
      when 'mismatch'    then case when p_field = 'age' then 'The document doesn''t show the new age.' else 'The document doesn''t show the new name.' end
      when 'not_valid'   then 'That isn''t a valid legal document.'
      when 'not_allowed' then 'That name can''t be used on Duleko. Please use your legal name only.'
      else null end
  end;
$$;

-- ---------------------------------------------------------------------
-- request_profile_change: send a request
-- ---------------------------------------------------------------------
-- p_field 'full_name' or 'age'. The photos are uploaded to the 'kyc'
-- bucket first, in the member's own folder. Needs an identity check from
-- the last 10 minutes, and uses it up.
create or replace function public.request_profile_change(
  p_field    text,
  p_value    text,
  p_reason   text,
  p_note     text,
  p_doc_type text,
  p_front    text,
  p_back     text default null
)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me       uuid := public.current_profile_id();
  folder   text := auth.uid()::text || '/';
  pr       public.profiles;
  v_value  text;
  v_old    text;
  v_note   text := nullif(left(trim(coalesce(p_note, '')), 300), '');
  v_front  text := nullif(trim(coalesce(p_front, '')), '');
  v_back   text := nullif(trim(coalesce(p_back, '')), '');
  v_method text;
  v_rule   text;
  v_age    integer;
  new_id   uuid;
begin
  if me is null then
    raise exception 'CHANGE_SIGN_IN' using errcode = 'insufficient_privilege';
  end if;
  if p_field is null or p_field not in ('full_name', 'age') then
    raise exception 'CHANGE_BAD_FIELD' using errcode = 'P0001';
  end if;
  select * into pr from public.profiles where id = me;

  if exists (select 1 from public.profile_change_requests
              where profile_id = me and field = p_field and status = 'pending') then
    raise exception 'CHANGE_PENDING' using errcode = 'P0001';
  end if;
  -- Keeps the team's queue for real changes.
  if (select count(*) from public.profile_change_requests
       where profile_id = me and status <> 'cancelled' and created_at > now() - interval '30 days') >= 3 then
    raise exception 'CHANGE_TOO_MANY' using errcode = 'P0001';
  end if;

  -- The new value.
  if p_field = 'full_name' then
    v_value := regexp_replace(trim(coalesce(p_value, '')), '\s+', ' ', 'g');
    v_old := pr.full_name;
    if char_length(v_value) not between 2 and 80 then
      raise exception 'CHANGE_BAD_NAME' using errcode = 'P0001';
    end if;
    if lower(v_value) = lower(regexp_replace(trim(pr.full_name), '\s+', ' ', 'g')) then
      raise exception 'CHANGE_SAME' using errcode = 'P0001';
    end if;
    v_rule := public.text_rule_violation(v_value);
    if v_rule is not null then
      raise exception '%', v_rule using errcode = 'check_violation', hint = 'full_name';
    end if;
    if p_reason is null or p_reason not in ('typo', 'marriage', 'legal_change', 'other') then
      raise exception 'CHANGE_BAD_REASON' using errcode = 'P0001';
    end if;
  else
    if coalesce(trim(p_value), '') !~ '^[0-9]{1,3}$' then
      raise exception 'CHANGE_BAD_AGE' using errcode = 'P0001';
    end if;
    v_age := trim(p_value)::integer;
    if v_age not between 18 and 100 then
      raise exception 'CHANGE_BAD_AGE' using errcode = 'P0001';
    end if;
    v_value := v_age::text;
    v_old := pr.age::text;
    if pr.age is not distinct from v_age then
      raise exception 'CHANGE_SAME' using errcode = 'P0001';
    end if;
    if p_reason is null or p_reason not in ('typo', 'out_of_date', 'legal_change', 'other') then
      raise exception 'CHANGE_BAD_REASON' using errcode = 'P0001';
    end if;
  end if;
  if p_reason = 'other' and v_note is null then
    raise exception 'CHANGE_NOTE_REQUIRED' using errcode = 'P0001';
  end if;

  -- The document.
  if p_doc_type is null or p_doc_type not in ('citizenship', 'national_id', 'driving_license', 'passport') then
    raise exception 'CHANGE_BAD_DOCUMENT' using errcode = 'P0001';
  end if;
  if v_front is null then
    raise exception 'CHANGE_DOCUMENT_REQUIRED' using errcode = 'P0001';
  end if;
  if p_doc_type = 'passport' then
    v_back := null;
  elsif v_back is null then
    raise exception 'CHANGE_BACK_REQUIRED' using errcode = 'P0001';
  end if;
  if left(v_front, length(folder)) <> folder or (v_back is not null and left(v_back, length(folder)) <> folder)
     or not exists (select 1 from storage.objects where bucket_id = 'kyc' and name = v_front)
     or (v_back is not null and not exists (select 1 from storage.objects where bucket_id = 'kyc' and name = v_back)) then
    raise exception 'CHANGE_BAD_FILE' using errcode = 'P0001';
  end if;

  -- It's really them: a check from the last 10 minutes, used up here.
  update public.identity_checks
     set confirmed_at = null, updated_at = now()
   where user_id = auth.uid()
     and confirmed_at > now() - interval '10 minutes'
  returning method into v_method;
  if v_method is null then
    raise exception 'CHANGE_CONFIRM_FIRST' using errcode = 'P0001';
  end if;

  insert into public.profile_change_requests
    (profile_id, field, old_value, new_value, reason, note, doc_type, front_path, back_path, confirmed_with)
  values (me, p_field, v_old, v_value, p_reason, v_note, p_doc_type, v_front, v_back, v_method)
  returning id into new_id;

  insert into public.notifications (profile_id, kind, title_en, title_ne, body_en, body_ne, actor_name, related_profile_id)
  select s.profile_id, 'profile_change_review',
         case when p_field = 'age' then 'Age change to check' else 'Name change to check' end,
         case when p_field = 'age' then 'जाँच्नुपर्ने उमेर परिवर्तन' else 'जाँच्नुपर्ने नाम परिवर्तन' end,
         case when p_field = 'age'
           then pr.full_name || ' asked to change their age from ' || coalesce(v_old, '-') || ' to ' || v_value || '. See it in Profile changes.'
           else pr.full_name || ' asked to change their name to ' || v_value || '. See it in Profile changes.' end,
         case when p_field = 'age'
           then pr.full_name || 'ले आफ्नो उमेर ' || coalesce(v_old, '-') || ' बाट ' || v_value || ' बनाउन अनुरोध गर्नुभयो। प्रोफाइल परिवर्तनमा हेर्नुहोस्।'
           else pr.full_name || 'ले आफ्नो नाम बदलेर ' || v_value || ' राख्न अनुरोध गर्नुभयो। प्रोफाइल परिवर्तनमा हेर्नुहोस्।' end,
         pr.full_name, me
    from public.staff_roles s
   where s.profile_id <> me;

  return new_id;
end;
$$;

revoke execute on function public.request_profile_change(text, text, text, text, text, text, text) from public, anon;
grant execute on function public.request_profile_change(text, text, text, text, text, text, text) to authenticated;

-- The member takes back a request nobody has decided yet.
create or replace function public.cancel_profile_change(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.profile_change_requests
     set status = 'cancelled', cancelled_at = now()
   where id = p_id
     and profile_id = public.current_profile_id()
     and status = 'pending';
  if not found then
    raise exception 'CHANGE_GONE' using errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function public.cancel_profile_change(uuid) from public, anon;
grant execute on function public.cancel_profile_change(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- staff_profile_changes: the Profile changes screen
-- ---------------------------------------------------------------------
-- p_view 'waiting' (oldest first) or 'all' (newest first). Each row has
-- the member as they are now, and the ID their badge came from, if any,
-- to hold next to the new document.
create or replace function public.staff_profile_changes(
  p_view   text    default 'waiting',
  p_limit  integer default 20,
  p_offset integer default 0
)
returns table (
  id               uuid,
  field            text,
  old_value        text,
  new_value        text,
  reason           text,
  note             text,
  doc_type         text,
  front_path       text,
  back_path        text,
  confirmed_with   text,
  status           text,
  created_at       timestamptz,
  decided_at       timestamptz,
  decided_by_name  text,
  reject_reason    text,
  reject_note      text,
  cancelled_at     timestamptz,
  profile_id       uuid,
  profile_name     text,
  avatar_url       text,
  member_no        text,
  district         text,
  municipality     text,
  age              integer,
  joined_at        timestamptz,
  is_verified      boolean,
  kyc_documents    jsonb,
  changes_before   bigint,
  requests_30d     bigint,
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
    select r.id, r.field, r.old_value, r.new_value, r.reason, r.note,
           r.doc_type, r.front_path, r.back_path, r.confirmed_with,
           r.status, r.created_at, r.decided_at, dp.full_name, r.reject_reason, r.reject_note, r.cancelled_at,
           pr.id, pr.full_name, pr.avatar_url, pr.member_no, pr.district, pr.municipality, pr.age::integer, pr.created_at,
           exists (select 1 from public.profile_verifications v where v.profile_id = pr.id),
           coalesce(kyc.documents, '[]'::jsonb),
           (select count(*) from public.profile_change_requests o
             where o.profile_id = r.profile_id and o.status = 'approved' and o.id <> r.id),
           (select count(*) from public.profile_change_requests o
             where o.profile_id = r.profile_id and o.created_at > now() - interval '30 days'),
           count(*) over ()
      from public.profile_change_requests r
      join public.profiles pr on pr.id = r.profile_id
      left join public.profiles dp on dp.id = r.decided_by
      left join lateral (
        select jsonb_agg(jsonb_build_object('doc_type', d.doc_type, 'front_path', d.front_path, 'back_path', d.back_path)) as documents
          from public.kyc_documents d
         where d.submission_id = (
           select k.id from public.kyc_submissions k
            where k.profile_id = pr.id and k.status = 'approved'
            order by k.reviewed_at desc nulls last
            limit 1
         )
      ) kyc on true
     where p_view = 'all' or r.status = 'pending'
     order by
       case when p_view = 'waiting' then r.created_at end asc,
       r.created_at desc
     limit greatest(1, least(coalesce(p_limit, 20), 100))
     offset greatest(0, coalesce(p_offset, 0));
end;
$$;

revoke execute on function public.staff_profile_changes(text, integer, integer) from public, anon;
grant execute on function public.staff_profile_changes(text, integer, integer) to authenticated;

create or replace function public.count_profile_changes_waiting()
returns integer
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then
    raise exception 'Staff only' using errcode = 'insufficient_privilege';
  end if;
  return (select count(*) from public.profile_change_requests where status = 'pending');
end;
$$;

revoke execute on function public.count_profile_changes_waiting() from public, anon;
grant execute on function public.count_profile_changes_waiting() to authenticated;

-- ---------------------------------------------------------------------
-- decide_profile_change: staff approve (the profile changes now) or
-- reject with a reason. 'other' needs a note, which the member reads.
-- ---------------------------------------------------------------------
create or replace function public.decide_profile_change(
  p_id      uuid,
  p_approve boolean,
  p_reason  text default null,
  p_note    text default null
)
returns void
language plpgsql security definer set search_path = public as $$
declare
  me     uuid := public.current_profile_id();
  r      public.profile_change_requests;
  v_code text;
  v_note text := nullif(left(trim(coalesce(p_note, '')), 300), '');
  v_why  text;
begin
  if not public.is_staff() then
    raise exception 'Staff only' using errcode = 'insufficient_privilege';
  end if;

  select * into r from public.profile_change_requests where profile_change_requests.id = p_id for update;
  if not found then
    raise exception 'CHANGE_GONE' using errcode = 'P0001';
  end if;
  if r.status <> 'pending' then
    raise exception 'CHANGE_DECIDED' using errcode = 'P0001';
  end if;
  -- Someone else on the team checks a staff member's own request.
  if r.profile_id = me then
    raise exception 'CHANGE_OWN' using errcode = 'P0001';
  end if;

  if p_approve then
    -- Marked first: the lock on profiles lets exactly this value through.
    update public.profile_change_requests
       set status = 'approved', decided_by = me, decided_at = now(),
           reject_reason = null, reject_note = null
     where profile_change_requests.id = p_id;

    if r.field = 'full_name' then
      update public.profiles set full_name = r.new_value where profiles.id = r.profile_id;
    else
      update public.profiles set age = r.new_value::integer where profiles.id = r.profile_id;
    end if;

    insert into public.notifications (profile_id, kind, title_en, title_ne, body_en, body_ne)
    values (r.profile_id, 'profile_change',
      case when r.field = 'age' then 'Your age was updated' else 'Your name was changed' end,
      case when r.field = 'age' then 'तपाईंको उमेर अद्यावधिक भयो' else 'तपाईंको नाम बदलियो' end,
      case when r.field = 'age'
        then 'The Duleko team checked your document. Your profile now shows your age as ' || r.new_value || '.'
        else 'The Duleko team checked your document. Your profile now shows the name ' || r.new_value || '.' end,
      case when r.field = 'age'
        then 'डुलेको टोलीले तपाईंको कागजात जाँच्यो। अब तपाईंको प्रोफाइलमा उमेर ' || r.new_value || ' देखिन्छ।'
        else 'डुलेको टोलीले तपाईंको कागजात जाँच्यो। अब तपाईंको प्रोफाइलमा ' || r.new_value || ' नाम देखिन्छ।' end);
    return;
  end if;

  v_code := coalesce(nullif(p_reason, ''), 'other');
  if v_code not in ('unclear', 'mismatch', 'not_valid', 'not_allowed', 'other') then
    raise exception 'CHANGE_BAD_REASON' using errcode = 'P0001';
  end if;
  if v_code = 'other' and v_note is null then
    raise exception 'CHANGE_REASON_REQUIRED' using errcode = 'P0001';
  end if;

  update public.profile_change_requests
     set status = 'rejected', decided_by = me, decided_at = now(),
         reject_reason = v_code, reject_note = v_note
   where profile_change_requests.id = p_id;

  insert into public.notifications (profile_id, kind, title_en, title_ne, body_en, body_ne)
  values (r.profile_id, 'profile_change',
    case when r.field = 'age' then 'Age change not approved' else 'Name change not approved' end,
    case when r.field = 'age' then 'उमेर परिवर्तन स्वीकृत भएन' else 'नाम परिवर्तन स्वीकृत भएन' end,
    concat_ws(' ', public.profile_change_reject_text(v_code, r.field, 'en'), v_note,
              'You can send a new request from your profile.'),
    concat_ws(' ', public.profile_change_reject_text(v_code, r.field, 'ne'), v_note,
              'तपाईं आफ्नो प्रोफाइलबाट नयाँ अनुरोध पठाउन सक्नुहुन्छ।'));
end;
$$;

revoke execute on function public.decide_profile_change(uuid, boolean, text, text) from public, anon;
grant execute on function public.decide_profile_change(uuid, boolean, text, text) to authenticated;
