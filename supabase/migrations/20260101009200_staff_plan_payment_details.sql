-- Run after 9100.
--
-- Staff see everything about a plan payment in one place (Staff plans →
-- tap a payment):
--
--   the payment      plan, amount, method, transaction ID, note, the
--                    screenshot, when it was sent, its status, who checked
--                    it and when, the reason if it was turned down
--   paid into        the Duleko account as it is now (bank or wallet, name,
--                    number, QR), besides the label saved with the payment
--   the member       name, photo, membership ID, place, when they joined,
--                    verified or not, working or hiring, and their phone
--                    and email so staff can ask about a payment
--   their plan       where they stand now (plan_summary_for), and the plan
--                    this payment started, if it was confirmed
--   their payments   every plan payment they've sent, newest first
--
-- Also staff_plan_subscriptions(): everyone who took a plan, with when it
-- started and who approved it (bottom of this file).
--
-- staff_plan_payment() is for any staff role, like the list itself (RLS
-- plan_payments_read). Only admins confirm or turn down (9000).

create or replace function public.staff_plan_payment(p_payment uuid)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  pay public.plan_payments;
begin
  if not public.is_staff() then
    raise exception 'STAFF_ONLY' using errcode = 'insufficient_privilege';
  end if;
  select * into pay from public.plan_payments where id = p_payment;
  if not found then
    raise exception 'Payment not found' using errcode = 'no_data_found';
  end if;

  return jsonb_build_object(
    'payment', to_jsonb(pay) || jsonb_build_object(
      'reviewed_by_name', (select full_name from public.profiles where id = pay.reviewed_by)),
    'paid_to', (
      select jsonb_build_object(
               'id', m.id, 'kind', m.kind, 'bank_code', m.bank_code, 'bank_name', m.bank_name,
               'branch', m.branch, 'account_number', m.account_number, 'account_name', m.account_name,
               'wallet_id', m.wallet_id, 'qr_url', m.qr_url, 'is_primary', m.is_primary)
        from public.payment_methods m
       where m.id = pay.paid_to_id),
    'member', (
      select jsonb_build_object(
               'id', p.id, 'full_name', p.full_name, 'avatar_url', p.avatar_url, 'member_no', p.member_no,
               'province', p.province, 'district', p.district, 'municipality', p.municipality,
               'ward', p.ward, 'locality', p.locality,
               'created_at', p.created_at, 'offers_work', p.offers_work,
               'is_verified', exists (select 1 from public.profile_verifications v where v.profile_id = p.id),
               'phone', (select c.phone from public.profile_contacts c where c.profile_id = p.id),
               'email', (select u.email from auth.users u where u.id = p.user_id))
        from public.profiles p
       where p.id = pay.profile_id),
    'plan', public.plan_summary_for(pay.profile_id),
    'started', (
      select jsonb_build_object('plan', w.plan, 'starts_at', w.starts_at, 'ends_at', w.ends_at,
                                'ended_early_at', w.ended_early_at)
        from public.worker_plans w
       where w.payment_id = pay.id
       order by w.created_at desc
       limit 1),
    'history', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', h.id, 'plan', h.plan, 'amount', h.amount, 'status', h.status,
               'paid_to_label', h.paid_to_label, 'created_at', h.created_at, 'reviewed_at', h.reviewed_at)
             order by h.created_at desc)
        from public.plan_payments h
       where h.profile_id = pay.profile_id), '[]'::jsonb));
end;
$$;

revoke execute on function public.staff_plan_payment(uuid) from public, anon;
grant execute on function public.staff_plan_payment(uuid) to authenticated;

-- The answered list (newest checked first) reads plan_payments directly.
create index if not exists plan_payments_reviewed_idx
  on public.plan_payments (reviewed_at desc) where status <> 'reported';

-- ---------------------------------------------------------------------
-- Subscriptions: everyone who took a plan
-- ---------------------------------------------------------------------
-- Every worker_plans row, newest start first: the member, the plan, when
-- it started and ends (or ended early), how it came about (a confirmed
-- payment, or staff), who approved it - the admin who confirmed the
-- payment, or who set it - and the payment's amount. Staff group them by
-- plan, and by now / ended, on Staff plans.
create or replace function public.staff_plan_subscriptions()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then
    raise exception 'STAFF_ONLY' using errcode = 'insufficient_privilege';
  end if;
  return coalesce((
    select jsonb_agg(row_to_json(s)::jsonb order by s.starts_at desc)
      from (
        select w.id, w.profile_id, p.full_name, p.avatar_url, p.member_no,
               w.plan, w.starts_at, w.ends_at, w.ended_early_at, w.source, w.note,
               w.payment_id, w.created_at,
               (select a.full_name from public.profiles a where a.id = w.set_by) as approved_by_name,
               pay.amount, pay.paid_to_label
          from public.worker_plans w
          join public.profiles p on p.id = w.profile_id
          left join public.plan_payments pay on pay.id = w.payment_id
         where w.ends_at > w.starts_at
         order by w.starts_at desc
         limit 1000
      ) s), '[]'::jsonb);
end;
$$;

revoke execute on function public.staff_plan_subscriptions() from public, anon;
grant execute on function public.staff_plan_subscriptions() to authenticated;
