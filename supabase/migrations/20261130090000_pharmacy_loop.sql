-- Pharmacy loop: patient labels for pharmacies, demo pharmacies, applying a reply on reservation.

-- Distance between the patient (when they sent it) and the pharmacy. Lets the pharmacy see how far
-- away the patient is without ever seeing their location.
alter table public.requests add column distance_km numeric(7, 2);

-- "Abu B." style label: enough for the pharmacy to recognise the request, nothing more.
create function public.request_patient_label(request_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when coalesce(trim(pr.full_name), '') = '' then 'Patient'
    when position(' ' in trim(pr.full_name)) = 0 then trim(pr.full_name)
    else split_part(trim(pr.full_name), ' ', 1) || ' '
      || upper(left(regexp_replace(trim(pr.full_name), '^.*\s', ''), 1)) || '.'
  end
  from public.requests r
  join public.pharmacies ph on ph.id = r.pharmacy_id
  join public.prescriptions p on p.id = r.prescription_id
  join public.profiles pr on pr.id = p.patient_id
  where r.id = request_patient_label.request_id
    and ph.owner_id = auth.uid()
    and ph.status = 'approved';
$$;

revoke execute on function public.request_patient_label(uuid) from public, anon;
grant execute on function public.request_patient_label(uuid) to authenticated;

-- Demo pharmacies: always listed and auto-reply, so the full flow works anywhere.
-- Fixed ids keep this idempotent.
insert into public.pharmacies (
  id, owner_id, name, pharmacist_name, address, location, ntn, status,
  accepting_requests, is_demo, rating, submitted_at
) values
  (
    '0d3e7a10-0000-4000-8000-00000000d001', null,
    'Shifa Care Pharmacy (Demo)', 'Ayesha Siddiqui',
    '14-C Main Boulevard, Gulberg III, Lahore',
    extensions.st_setsrid(extensions.st_makepoint(74.3487, 31.5112), 4326)::extensions.geography,
    null, 'approved', true, true, 4.7, now()
  ),
  (
    '0d3e7a10-0000-4000-8000-00000000d002', null,
    'Al-Noor Medicos (Demo)', 'Bilal Ahmed',
    'Shop 3, Khayaban-e-Roomi, Block 5, Clifton, Karachi',
    extensions.st_setsrid(extensions.st_makepoint(67.0302, 24.8141), 4326)::extensions.geography,
    null, 'approved', true, true, 4.5, now()
  ),
  (
    '0d3e7a10-0000-4000-8000-00000000d003', null,
    'Margalla Health Pharmacy (Demo)', 'Sana Raza',
    'Block 12, F-7 Markaz, Islamabad',
    extensions.st_setsrid(extensions.st_makepoint(73.0553, 33.7206), 4326)::extensions.geography,
    null, 'approved', true, true, 4.8, now()
  )
on conflict (id) do nothing;

-- A real column default (instead of only the insert trigger) means clients don't have to send a
-- pickup code. Security definer so the collision check sees every reservation.
create function public.new_pickup_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  candidate text;
begin
  for attempt in 1..50 loop
    candidate := 'DY-' || lpad(floor(random() * 10000)::integer::text, 4, '0');
    if not exists (select 1 from public.reservations where pickup_code = candidate) then
      return candidate;
    end if;
  end loop;
  raise exception 'could not allocate a unique pickup code';
end;
$$;

revoke execute on function public.new_pickup_code() from public, anon;
grant execute on function public.new_pickup_code() to authenticated, service_role;

alter table public.reservations alter column pickup_code set default public.new_pickup_code();

-- Held reservations that ran out of time don't block reserving again elsewhere.
create function public.expire_stale_reservations()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.reservations
  set status = 'expired'
  where prescription_id = new.prescription_id
    and status = 'reserved'
    and held_until < now();
  return new;
end;
$$;

create trigger reservations_expire_stale
  before insert on public.reservations
  for each row execute function public.expire_stale_reservations();

-- On reservation, the chosen pharmacy's reply becomes the prescription of record:
-- its corrections are written into the items and it is marked as verified by that pharmacy.
-- corrections look like { "field": { "from": ..., "to": ... } }.
create function public.apply_reserved_quote()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  q public.quotes;
  line jsonb;
  c jsonb;
begin
  select * into q from public.quotes where id = new.quote_id;
  if not found then
    return new;
  end if;

  for line in select value from jsonb_array_elements(coalesce(q.lines, '[]'::jsonb)) loop
    c := line -> 'corrections';
    if c is null or jsonb_typeof(c) <> 'object' or c = '{}'::jsonb then
      continue;
    end if;

    update public.prescription_items i
    set
      medicine_name = coalesce(nullif(c -> 'medicine_name' ->> 'to', ''), i.medicine_name),
      strength = case when c ? 'strength' then nullif(c -> 'strength' ->> 'to', '') else i.strength end,
      morning = coalesce((c -> 'morning' ->> 'to')::numeric, i.morning),
      noon = coalesce((c -> 'noon' ->> 'to')::numeric, i.noon),
      night = coalesce((c -> 'night' ->> 'to')::numeric, i.night),
      duration_days = case
        when c ? 'duration_days' then nullif(c -> 'duration_days' ->> 'to', '')::integer
        else i.duration_days
      end,
      total_qty = case
        when c ? 'total_qty' then nullif(c -> 'total_qty' ->> 'to', '')::integer
        else i.total_qty
      end,
      corrected_by_pharmacist = true
    where i.id = (line ->> 'item_id')::uuid
      and i.prescription_id = new.prescription_id;
  end loop;

  if q.verdict in ('verified', 'corrected') then
    update public.prescriptions
    set verified_by_pharmacy_id = new.pharmacy_id,
        verified_at = coalesce(q.created_at, now())
    where id = new.prescription_id;
  end if;

  return new;
end;
$$;

create trigger reservations_apply_quote
  after insert on public.reservations
  for each row execute function public.apply_reserved_quote();

revoke execute on function public.expire_stale_reservations() from public, anon, authenticated;
revoke execute on function public.apply_reserved_quote() from public, anon, authenticated;

-- Patients may only reserve a reply that has at least one medicine available.
drop policy "reservations: patient reserves own quote" on public.reservations;

create policy "reservations: patient reserves own quote"
  on public.reservations for insert to authenticated
  with check (
    patient_id = auth.uid()
    and exists (
      select 1
      from public.quotes q
      join public.requests r on r.id = q.request_id
      join public.prescriptions p on p.id = r.prescription_id
      where q.id = reservations.quote_id
        and q.verdict <> 'unreadable'
        and r.pharmacy_id = reservations.pharmacy_id
        and p.id = reservations.prescription_id
        and p.patient_id = auth.uid()
        and exists (
          select 1 from jsonb_array_elements(q.lines) l
          where l ->> 'availability' in ('in_stock', 'same_salt')
        )
    )
  );
