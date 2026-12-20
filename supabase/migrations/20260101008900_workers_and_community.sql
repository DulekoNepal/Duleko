-- =====================================================================
-- Duleko MVP :: 8900 :: Workers and hirers, and the Duleko community
-- =====================================================================
-- Run after 8800.
--
-- December 2026 update list, the parts agreed to build first:
--
-- profiles.offers_work     - "Show me as a worker". Only people with it on
--                            (and at least one skill, as before) appear in
--                            skill listings, search, the map, skill counts
--                            and new-job alerts. Someone hiring can still
--                            keep skills on their own profile.
-- profiles.setup_choices_at - when this member answered the one-time
--                            questions (worker or hiring, who can call).
--                            null = ask on their next visit, existing
--                            members and new ones alike.
-- community_people()       - the Duleko community list: everyone, hirers
--                            and workers, for members only. No distances
--                            or points, only district and municipality.
--
-- The five listing functions below are copied from their latest versions
-- (search_workers and map_people 8300, map_area_counts 6200, skill_counts
-- 0300, fan_out_job_post 8000) with one line added: "and p.offers_work".
-- =====================================================================

alter table public.profiles add column if not exists offers_work boolean not null default true;
alter table public.profiles add column if not exists setup_choices_at timestamptz;

-- Start everyone where they really are today: someone with no skills was
-- never listed, so they start as hiring. Everyone is asked again anyway.
update public.profiles p
   set offers_work = exists (select 1 from public.user_skills us where us.profile_id = p.id);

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
  p_near_district text   default null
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
  skill_verified boolean
)
language sql stable security definer set search_path = public as $$
  with me as (select public.current_profile_id() as pid),
  base as (
    select p.*,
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
    exists (select 1 from public.skill_verifications sv where sv.profile_id = b.id)
  from base b
  order by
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

create or replace function public.map_people(
  p_south double precision,
  p_west  double precision,
  p_north double precision,
  p_east  double precision,
  p_skill text    default null,
  p_limit integer default 300
)
returns table (
  id           uuid,
  full_name    text,
  avatar_url   text,
  rating       numeric,
  rating_count integer,
  is_available boolean,
  is_verified  boolean,
  staff_role   text,
  skills       jsonb,
  lat          double precision,
  lng          double precision,
  exact        boolean,
  skill_verified boolean
)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.avatar_url, p.rating, p.rating_count, p.is_available,
         exists (select 1 from public.profile_verifications pv where pv.profile_id = p.id),
         (select sr.role from public.staff_roles sr where sr.profile_id = p.id),
         coalesce((select jsonb_agg(jsonb_build_object(
                     'id', s.id, 'name_en', s.name_en, 'name_ne', s.name_ne,
                     'emoji', s.emoji, 'category', s.category) order by s.sort_order)
                     from public.user_skills us join public.skills s on s.id = us.skill_id
                    where us.profile_id = p.id), '[]'::jsonb),
         pt.lat, pt.lng, pt.exact,
         exists (select 1 from public.skill_verifications sv where sv.profile_id = p.id)
    from public.profiles p
    cross join lateral public.public_point(p.id) pt
   where public.current_profile_id() is not null
     and p.id <> public.current_profile_id()
     and not public.is_profile_suspended(p.id)
     and exists (select 1 from public.user_skills us where us.profile_id = p.id)
     and p.offers_work
     and (p_skill is null or exists (
           select 1 from public.user_skills us where us.profile_id = p.id and us.skill_id = p_skill))
     and pt.lat between p_south and p_north
     and pt.lng between p_west and p_east
   order by p.is_available desc, p.rating desc, p.rating_count desc
   limit greatest(1, least(coalesce(p_limit, 300), 500));
$$;

create or replace function public.map_area_counts(
  p_south double precision,
  p_west  double precision,
  p_north double precision,
  p_east  double precision,
  p_skill text default null
)
returns table (
  lat          double precision,
  lng          double precision,
  people       integer,
  district     text,
  municipality text
)
language sql stable security definer set search_path = public as $$
  with here as (
    select public.wide_area_coord(public.area_coord(pl.lat)) as cell_lat,
           public.wide_area_coord(public.area_coord(pl.lng)) as cell_lng,
           p.district,
           p.municipality
      from public.profiles p
      join public.profile_locations pl on pl.profile_id = p.id
     where not public.is_profile_suspended(p.id)
       and exists (select 1 from public.user_skills us where us.profile_id = p.id)
       and p.offers_work
       and (p_skill is null or exists (
             select 1 from public.user_skills us where us.profile_id = p.id and us.skill_id = p_skill))
       and public.area_coord(pl.lat) between p_south - 0.05 and p_north + 0.05
       and public.area_coord(pl.lng) between p_west - 0.05 and p_east + 0.05
  ),
  squares as (
    select cell_lat, cell_lng, count(*)::integer as people
      from here
     group by cell_lat, cell_lng
  ),
  names as (
    select distinct on (cell_lat, cell_lng) cell_lat, cell_lng, district, municipality
      from here
     group by cell_lat, cell_lng, district, municipality
     order by cell_lat, cell_lng, count(*) desc, (municipality is null), district, municipality
  )
  select s.cell_lat, s.cell_lng, s.people, n.district, n.municipality
    from squares s
    join names n using (cell_lat, cell_lng)
   limit 500;
$$;

create or replace function public.skill_counts(
  p_district text default null
)
returns table (skill_id text, worker_count bigint)
language sql stable as $$
  select us.skill_id, count(distinct p.id)
    from public.user_skills us
    join public.profiles p on p.id = us.profile_id
   where p.id is distinct from public.current_profile_id()
     and p.offers_work
     and (p_district is null or p.district = p_district)
   group by us.skill_id;
$$;

create or replace function public.fan_out_job_post()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  poster_name text;
  skill_en    text;
  skill_ne    text;
  -- "Rs 500 / hr": the unit rides along with the amount (8000).
  budget_en   text := public.job_budget_text(new.budget_min, new.budget_max, 'en')
                      || coalesce(public.job_price_unit_text(new.price_unit, 'en'), '');
  budget_ne   text := public.job_budget_text(new.budget_min, new.budget_max, 'ne')
                      || coalesce(public.job_price_unit_text(new.price_unit, 'ne'), '');
begin
  if new.kind = 'offer' then
    return null;
  end if;

  select full_name into poster_name from public.profiles where id = new.employer_profile_id;
  select name_en, name_ne into skill_en, skill_ne from public.skills where id = new.skill_id;

  insert into public.notifications
    (profile_id, kind, title_en, title_ne, body_en, body_ne, job_post_id, actor_name)
  select p.id, 'job_post',
         'New work near you: ' || new.title,
         'नजिकै नयाँ काम: ' || new.title,
         poster_name || ' needs ' || coalesce(skill_en, 'help') || ' work in ' || new.district
           || coalesce(' (' || budget_en || ')', '') || '. Send an offer if you can do it.',
         poster_name || 'लाई ' || public.district_label(new.district, 'ne') || 'मा ' || coalesce(skill_ne || ' ', '') || 'काम चाहिएको छ'
           || coalesce(' (' || budget_ne || ')', '') || '। गर्न सक्नुहुन्छ भने प्रस्ताव पठाउनुहोस्।',
         new.id, poster_name
    from public.profiles p
   where p.id <> new.employer_profile_id
     and p.district = new.district
     and p.is_available
     and p.offers_work
     and exists (select 1 from public.user_skills us
                  where us.profile_id = p.id and us.skill_id = new.skill_id)
     and not public.is_profile_suspended(p.id)
   order by (p.municipality is not distinct from new.municipality) desc,
            p.rating desc, p.rating_count desc, p.created_at desc
   limit 30;

  return null;
end;
$$;

-- ---------------------------------------------------------------------
-- The Duleko community: everyone, for members only
-- ---------------------------------------------------------------------
create or replace function public.community_people(
  p_query    text    default null,
  p_district text    default null,
  p_kind     text    default null,   -- null = everyone, 'workers', 'hiring'
  p_limit    integer default 30,
  p_offset   integer default 0
)
returns table (
  id             uuid,
  full_name      text,
  avatar_url     text,
  district       text,
  municipality   text,
  offers_work    boolean,
  is_verified    boolean,
  staff_role     text,
  skill_verified boolean,
  skills         jsonb,
  is_friend      boolean
)
language sql stable security definer set search_path = public as $$
  with me as (select public.current_profile_id() as pid),
  people as (
    select p.*,
           exists (
             select 1 from public.friendships f, me
              where f.status = 'accepted'
                and ((f.requester_profile_id = p.id and f.addressee_profile_id = me.pid)
                  or (f.addressee_profile_id = p.id and f.requester_profile_id = me.pid))
           ) as friend,
           (p.offers_work and exists (select 1 from public.user_skills us where us.profile_id = p.id)) as working
      from public.profiles p
      cross join me
     where me.pid is not null
       and p.id <> me.pid
       and not public.is_profile_suspended(p.id)
       and (p_query is null or trim(p_query) = '' or p.full_name ilike '%' || trim(p_query) || '%')
       and (p_district is null or p.district = p_district)
  )
  select pp.id, pp.full_name, pp.avatar_url, pp.district, pp.municipality,
         pp.working,
         exists (select 1 from public.profile_verifications pv where pv.profile_id = pp.id),
         (select sr.role from public.staff_roles sr where sr.profile_id = pp.id),
         exists (select 1 from public.skill_verifications sv where sv.profile_id = pp.id),
         coalesce((select jsonb_agg(jsonb_build_object(
                     'id', s.id, 'name_en', s.name_en, 'name_ne', s.name_ne,
                     'emoji', s.emoji, 'category', s.category) order by s.sort_order)
                     from public.user_skills us join public.skills s on s.id = us.skill_id
                    where us.profile_id = pp.id), '[]'::jsonb),
         pp.friend
    from people pp
   where p_kind is null
      or (p_kind = 'workers' and pp.working)
      or (p_kind = 'hiring' and not pp.working)
   order by pp.friend desc, pp.created_at desc, pp.id
   limit greatest(1, least(coalesce(p_limit, 30), 100))
  offset greatest(0, coalesce(p_offset, 0));
$$;

revoke execute on function public.community_people(text, text, text, integer, integer) from public, anon;
grant execute on function public.community_people(text, text, text, integer, integer) to authenticated;
