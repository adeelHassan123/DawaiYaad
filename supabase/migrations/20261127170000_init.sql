-- Extensions -----------------------------------------------------------------

create extension if not exists postgis with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Enums ----------------------------------------------------------------------

create type public.user_role as enum ('patient', 'caregiver', 'pharmacy', 'admin');
create type public.pharmacy_status as enum ('pending', 'approved', 'info_requested', 'rejected');
create type public.doc_type as enum ('license', 'registration', 'cnic_front', 'cnic_back');
create type public.rx_status as enum (
  'scanned', 'sent', 'verified', 'corrected', 'unreadable', 'reserved', 'collected', 'active'
);
create type public.request_status as enum ('sent', 'replied', 'expired');
create type public.quote_verdict as enum ('verified', 'corrected', 'unreadable');
create type public.reservation_status as enum ('reserved', 'collected', 'expired');
create type public.dose_status as enum ('taken', 'snoozed', 'skipped', 'missed');
create type public.meal_timing as enum (
  'before_meal', 'after_meal', 'with_meal', 'empty_stomach', 'bedtime', 'any'
);

-- Tables ---------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'patient',
  full_name text not null default '',
  phone text,
  breakfast_time time not null default '08:00',
  lunch_time time not null default '13:30',
  dinner_time time not null default '20:30',
  sleep_time time not null default '23:00',
  created_at timestamptz not null default now()
);

-- owner_id is nullable so demo pharmacies can exist without a login.
create table public.pharmacies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid unique references public.profiles (id) on delete cascade,
  name text not null,
  pharmacist_name text not null,
  address text not null,
  location extensions.geography (point, 4326),
  ntn text,
  status public.pharmacy_status not null default 'pending',
  admin_note text,
  accepting_requests boolean not null default true,
  is_demo boolean not null default false,
  rating numeric(2, 1) check (rating between 0 and 5),
  created_at timestamptz not null default now()
);

create table public.pharmacy_documents (
  id uuid primary key default gen_random_uuid(),
  pharmacy_id uuid not null references public.pharmacies (id) on delete cascade,
  type public.doc_type not null,
  file_path text not null,
  uploaded_at timestamptz not null default now(),
  unique (pharmacy_id, type)
);

create table public.medicines (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  generic_name text not null,
  strength text not null default '',
  form text not null,
  demo_price numeric(10, 2) not null check (demo_price >= 0),
  created_at timestamptz not null default now(),
  unique (name, strength)
);

create table public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  image_path text,
  doctor_name text,
  status public.rx_status not null default 'scanned',
  verified_by_pharmacy_id uuid references public.pharmacies (id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.prescription_items (
  id uuid primary key default gen_random_uuid(),
  prescription_id uuid not null references public.prescriptions (id) on delete cascade,
  medicine_name text not null,
  strength text,
  form text,
  morning numeric(3, 1) not null default 0 check (morning >= 0),
  noon numeric(3, 1) not null default 0 check (noon >= 0),
  night numeric(3, 1) not null default 0 check (night >= 0),
  timing public.meal_timing not null default 'after_meal',
  duration_days integer check (duration_days > 0),
  total_qty integer check (total_qty >= 0),
  confidence numeric(3, 2) check (confidence between 0 and 1),
  corrected_by_pharmacist boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  prescription_id uuid not null references public.prescriptions (id) on delete cascade,
  pharmacy_id uuid not null references public.pharmacies (id) on delete cascade,
  status public.request_status not null default 'sent',
  sent_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '15 minutes',
  created_at timestamptz not null default now(),
  unique (prescription_id, pharmacy_id)
);

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.requests (id) on delete cascade,
  verdict public.quote_verdict not null,
  total_price numeric(10, 2) check (total_price >= 0),
  note text,
  lines jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null unique references public.quotes (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  pharmacy_id uuid not null references public.pharmacies (id) on delete cascade,
  prescription_id uuid not null references public.prescriptions (id) on delete cascade,
  pickup_code text not null unique,
  qr_token uuid not null unique default gen_random_uuid(),
  held_until timestamptz not null default now() + interval '4 hours',
  status public.reservation_status not null default 'reserved',
  collected_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.alarms (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  item_id uuid not null references public.prescription_items (id) on delete cascade,
  time_of_day time not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.dose_logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  alarm_id uuid not null references public.alarms (id) on delete cascade,
  scheduled_at timestamptz not null,
  status public.dose_status not null,
  skip_reason text,
  acted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (alarm_id, scheduled_at)
);

-- Indexes --------------------------------------------------------------------

create index pharmacies_location_idx on public.pharmacies using gist (location);
create index pharmacies_status_idx on public.pharmacies (status);
create index medicines_name_trgm_idx on public.medicines using gin (name extensions.gin_trgm_ops);
create index prescriptions_patient_id_idx on public.prescriptions (patient_id);
create index prescriptions_verified_by_idx on public.prescriptions (verified_by_pharmacy_id);
create index prescription_items_prescription_id_idx on public.prescription_items (prescription_id);
create index requests_pharmacy_id_idx on public.requests (pharmacy_id);
create index reservations_patient_id_idx on public.reservations (patient_id);
create index reservations_pharmacy_id_idx on public.reservations (pharmacy_id);
create index reservations_prescription_id_idx on public.reservations (prescription_id);
create index alarms_patient_id_idx on public.alarms (patient_id);
create index alarms_item_id_idx on public.alarms (item_id);
create index dose_logs_patient_id_idx on public.dose_logs (patient_id);

-- One live reservation per prescription, so a prescription can't be filled twice.
create unique index reservations_one_active_per_rx
  on public.reservations (prescription_id)
  where status <> 'expired';

-- Helper functions -----------------------------------------------------------

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

create function public.my_pharmacy_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.pharmacies where owner_id = auth.uid();
$$;

create function public.pharmacy_can_see_prescription(rx uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.requests r
    join public.pharmacies p on p.id = r.pharmacy_id
    where r.prescription_id = rx
      and p.owner_id = auth.uid()
      and p.status = 'approved'
  );
$$;

-- Triggers -------------------------------------------------------------------

-- 'admin' is never accepted from sign-up metadata; admins are promoted by hand.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested text := new.raw_user_meta_data ->> 'role';
  new_role public.user_role := 'patient';
begin
  if requested in ('patient', 'caregiver', 'pharmacy') then
    new_role := requested::public.user_role;
  end if;

  insert into public.profiles (id, role, full_name, phone)
  values (
    new.id,
    new_role,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), ''),
    nullif(trim(new.raw_user_meta_data ->> 'phone'), '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Security definer so the collision check sees every reservation, not just the caller's.
create function public.set_pickup_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidate text;
  attempts integer := 0;
begin
  if new.pickup_code is not null then
    return new;
  end if;

  loop
    attempts := attempts + 1;
    candidate := 'DY-' || lpad(floor(random() * 10000)::integer::text, 4, '0');
    exit when not exists (select 1 from public.reservations where pickup_code = candidate);
    if attempts >= 50 then
      raise exception 'could not allocate a unique pickup code';
    end if;
  end loop;

  new.pickup_code := candidate;
  return new;
end;
$$;

create trigger reservations_set_pickup_code
  before insert on public.reservations
  for each row execute function public.set_pickup_code();

create function public.mark_prescription_reserved()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.prescriptions set status = 'reserved' where id = new.prescription_id;
  return new;
end;
$$;

create trigger reservations_mark_prescription
  after insert on public.reservations
  for each row execute function public.mark_prescription_reserved();

-- Patients may only move a prescription to 'active' (unverified schedule).
-- Every other status change comes from the Edge Functions or the triggers above.
create function public.guard_prescription_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated'
     and new.status is distinct from old.status
     and new.status <> 'active' then
    raise exception 'status % can only be set by the server', new.status
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger prescriptions_guard_status
  before update on public.prescriptions
  for each row execute function public.guard_prescription_status();

-- RPCs -----------------------------------------------------------------------

create function public.nearby_pharmacies(
  lat double precision,
  lng double precision,
  radius_km double precision default 15
)
returns table (
  id uuid,
  name text,
  pharmacist_name text,
  address text,
  latitude double precision,
  longitude double precision,
  rating numeric,
  is_demo boolean,
  accepting_requests boolean,
  distance_km double precision
)
language sql
stable
set search_path = ''
as $$
  with origin as (
    select extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography as g
  )
  select
    p.id,
    p.name,
    p.pharmacist_name,
    p.address,
    extensions.st_y(p.location::extensions.geometry),
    extensions.st_x(p.location::extensions.geometry),
    p.rating,
    p.is_demo,
    p.accepting_requests,
    extensions.st_distance(p.location, o.g) / 1000.0
  from public.pharmacies p, origin o
  where p.is_demo
     or (
       p.status = 'approved'
       and p.accepting_requests
       and p.location is not null
       and extensions.st_dwithin(p.location, o.g, radius_km * 1000)
     )
  order by 10 asc nulls last;
$$;

create function public.match_medicine(q text)
returns table (
  id uuid,
  name text,
  generic_name text,
  strength text,
  form text,
  demo_price numeric,
  score real
)
language sql
stable
set search_path = ''
as $$
  select m.id, m.name, m.generic_name, m.strength, m.form, m.demo_price, s.score
  from public.medicines m
  cross join lateral (
    select greatest(
      extensions.similarity(m.name, q),
      extensions.similarity(m.name || ' ' || m.strength, q),
      extensions.similarity(m.generic_name, q)
    ) as score
  ) s
  order by s.score desc, m.name
  limit 3;
$$;

-- Privileges -----------------------------------------------------------------
-- Explicit grants, so behaviour doesn't depend on the project's auto-expose setting.
-- Column lists keep server-owned fields (status, verification, flags) out of client hands.

revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;
grant usage on schema public to anon, authenticated;

grant select on all tables in schema public to authenticated;

grant update (full_name, phone, breakfast_time, lunch_time, dinner_time, sleep_time)
  on public.profiles to authenticated;

grant insert (owner_id, name, pharmacist_name, address, location, ntn)
  on public.pharmacies to authenticated;
grant update (name, pharmacist_name, address, location, ntn, accepting_requests)
  on public.pharmacies to authenticated;

grant insert (pharmacy_id, type, file_path), delete
  on public.pharmacy_documents to authenticated;
grant update (pharmacy_id, type, file_path, uploaded_at)
  on public.pharmacy_documents to authenticated;

grant insert (id, patient_id, image_path, doctor_name), delete
  on public.prescriptions to authenticated;
grant update (image_path, doctor_name, status)
  on public.prescriptions to authenticated;

grant insert (
  id, prescription_id, medicine_name, strength, form, morning, noon, night,
  timing, duration_days, total_qty, confidence
), delete on public.prescription_items to authenticated;
grant update (
  medicine_name, strength, form, morning, noon, night, timing, duration_days, total_qty, confidence
) on public.prescription_items to authenticated;

grant insert (quote_id, patient_id, pharmacy_id, prescription_id)
  on public.reservations to authenticated;

grant insert, update, delete on public.alarms to authenticated;
grant insert, update, delete on public.dose_logs to authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.my_pharmacy_id() to authenticated;
grant execute on function public.pharmacy_can_see_prescription(uuid) to authenticated;
grant execute on function public.nearby_pharmacies(double precision, double precision, double precision)
  to authenticated;
grant execute on function public.match_medicine(text) to authenticated;
revoke execute on function public.handle_new_user() from authenticated;
revoke execute on function public.set_pickup_code() from authenticated;
revoke execute on function public.mark_prescription_reserved() from authenticated;
revoke execute on function public.guard_prescription_status() from authenticated;

-- Row Level Security ---------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.pharmacies enable row level security;
alter table public.pharmacy_documents enable row level security;
alter table public.medicines enable row level security;
alter table public.prescriptions enable row level security;
alter table public.prescription_items enable row level security;
alter table public.requests enable row level security;
alter table public.quotes enable row level security;
alter table public.reservations enable row level security;
alter table public.alarms enable row level security;
alter table public.dose_logs enable row level security;

-- profiles: a pharmacy sees a patient's profile (and phone) only once a reservation exists.
create policy "profiles: read own, admin, or reserved patient"
  on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.reservations r
      where r.patient_id = profiles.id and r.pharmacy_id = public.my_pharmacy_id()
    )
  );

create policy "profiles: update own"
  on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- pharmacies
create policy "pharmacies: read approved, demo, own, or admin"
  on public.pharmacies for select to authenticated
  using (status = 'approved' or is_demo or owner_id = auth.uid() or public.is_admin());

create policy "pharmacies: pharmacy user registers own"
  on public.pharmacies for insert to authenticated
  with check (
    owner_id = auth.uid()
    and exists (select 1 from public.profiles where id = auth.uid() and role = 'pharmacy')
  );

create policy "pharmacies: owner updates own"
  on public.pharmacies for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- pharmacy_documents
create policy "pharmacy_documents: owner or admin reads"
  on public.pharmacy_documents for select to authenticated
  using (pharmacy_id = public.my_pharmacy_id() or public.is_admin());

create policy "pharmacy_documents: owner inserts"
  on public.pharmacy_documents for insert to authenticated
  with check (pharmacy_id = public.my_pharmacy_id());

create policy "pharmacy_documents: owner updates"
  on public.pharmacy_documents for update to authenticated
  using (pharmacy_id = public.my_pharmacy_id())
  with check (pharmacy_id = public.my_pharmacy_id());

create policy "pharmacy_documents: owner deletes"
  on public.pharmacy_documents for delete to authenticated
  using (pharmacy_id = public.my_pharmacy_id());

-- medicines
create policy "medicines: readable by signed-in users"
  on public.medicines for select to authenticated
  using (true);

-- prescriptions
create policy "prescriptions: patient or requested pharmacy reads"
  on public.prescriptions for select to authenticated
  using (patient_id = auth.uid() or public.pharmacy_can_see_prescription(id));

create policy "prescriptions: patient inserts own"
  on public.prescriptions for insert to authenticated
  with check (patient_id = auth.uid());

create policy "prescriptions: patient updates own"
  on public.prescriptions for update to authenticated
  using (patient_id = auth.uid())
  with check (patient_id = auth.uid());

create policy "prescriptions: patient deletes own"
  on public.prescriptions for delete to authenticated
  using (patient_id = auth.uid());

-- prescription_items: patients edit only until a pharmacist has verified the prescription.
create policy "prescription_items: patient or requested pharmacy reads"
  on public.prescription_items for select to authenticated
  using (
    public.pharmacy_can_see_prescription(prescription_id)
    or exists (
      select 1 from public.prescriptions p
      where p.id = prescription_items.prescription_id and p.patient_id = auth.uid()
    )
  );

create policy "prescription_items: patient inserts while unverified"
  on public.prescription_items for insert to authenticated
  with check (
    exists (
      select 1 from public.prescriptions p
      where p.id = prescription_items.prescription_id
        and p.patient_id = auth.uid()
        and p.verified_by_pharmacy_id is null
        and p.status in ('scanned', 'active')
    )
  );

create policy "prescription_items: patient updates while unverified"
  on public.prescription_items for update to authenticated
  using (
    exists (
      select 1 from public.prescriptions p
      where p.id = prescription_items.prescription_id
        and p.patient_id = auth.uid()
        and p.verified_by_pharmacy_id is null
        and p.status in ('scanned', 'active')
    )
  );

create policy "prescription_items: patient deletes while unverified"
  on public.prescription_items for delete to authenticated
  using (
    exists (
      select 1 from public.prescriptions p
      where p.id = prescription_items.prescription_id
        and p.patient_id = auth.uid()
        and p.verified_by_pharmacy_id is null
        and p.status in ('scanned', 'active')
    )
  );

-- requests: written only by the send-request Edge Function.
create policy "requests: patient or target pharmacy reads"
  on public.requests for select to authenticated
  using (
    pharmacy_id = public.my_pharmacy_id()
    or exists (
      select 1 from public.prescriptions p
      where p.id = requests.prescription_id and p.patient_id = auth.uid()
    )
  );

-- quotes: written only by the submit-reply Edge Function.
create policy "quotes: patient or replying pharmacy reads"
  on public.quotes for select to authenticated
  using (
    exists (
      select 1
      from public.requests r
      join public.prescriptions p on p.id = r.prescription_id
      where r.id = quotes.request_id
        and (r.pharmacy_id = public.my_pharmacy_id() or p.patient_id = auth.uid())
    )
  );

-- reservations: the patient reserves a non-unreadable quote on their own prescription.
create policy "reservations: patient or pharmacy reads"
  on public.reservations for select to authenticated
  using (patient_id = auth.uid() or pharmacy_id = public.my_pharmacy_id());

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
    )
  );

-- alarms
create policy "alarms: patient manages own"
  on public.alarms for all to authenticated
  using (patient_id = auth.uid())
  with check (
    patient_id = auth.uid()
    and exists (
      select 1
      from public.prescription_items i
      join public.prescriptions p on p.id = i.prescription_id
      where i.id = alarms.item_id and p.patient_id = auth.uid()
    )
  );

-- dose_logs
create policy "dose_logs: patient manages own"
  on public.dose_logs for all to authenticated
  using (patient_id = auth.uid())
  with check (
    patient_id = auth.uid()
    and exists (select 1 from public.alarms a where a.id = dose_logs.alarm_id and a.patient_id = auth.uid())
  );

-- Storage --------------------------------------------------------------------
-- prescriptions/{patient_id}/{prescription_id}.jpg
-- pharmacy-docs/{pharmacy_id}/{doc_type}.{ext}
-- prescriptions.image_path stores the object name inside the bucket ({patient_id}/{prescription_id}.jpg).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('prescriptions', 'prescriptions', false, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('pharmacy-docs', 'pharmacy-docs', false, 10485760, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do nothing;

create policy "prescriptions bucket: patient reads own"
  on storage.objects for select to authenticated
  using (bucket_id = 'prescriptions' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "prescriptions bucket: patient uploads own"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'prescriptions' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "prescriptions bucket: patient updates own"
  on storage.objects for update to authenticated
  using (bucket_id = 'prescriptions' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'prescriptions' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "prescriptions bucket: patient deletes own"
  on storage.objects for delete to authenticated
  using (bucket_id = 'prescriptions' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "prescriptions bucket: requested pharmacy reads"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'prescriptions'
    and exists (
      select 1 from public.prescriptions p
      where p.image_path = objects.name and public.pharmacy_can_see_prescription(p.id)
    )
  );

-- Owners can read back their own documents too, which storage needs for overwriting an upload.
create policy "pharmacy-docs bucket: owner or admin reads"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'pharmacy-docs'
    and (
      public.is_admin()
      or (storage.foldername(name))[1] = public.my_pharmacy_id()::text
    )
  );

create policy "pharmacy-docs bucket: owner uploads"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'pharmacy-docs'
    and (storage.foldername(name))[1] = public.my_pharmacy_id()::text
  );

create policy "pharmacy-docs bucket: owner updates"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'pharmacy-docs'
    and (storage.foldername(name))[1] = public.my_pharmacy_id()::text
  )
  with check (
    bucket_id = 'pharmacy-docs'
    and (storage.foldername(name))[1] = public.my_pharmacy_id()::text
  );

create policy "pharmacy-docs bucket: owner deletes"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'pharmacy-docs'
    and (storage.foldername(name))[1] = public.my_pharmacy_id()::text
  );

-- Realtime -------------------------------------------------------------------

alter publication supabase_realtime
  add table public.requests, public.quotes, public.reservations, public.prescriptions;
