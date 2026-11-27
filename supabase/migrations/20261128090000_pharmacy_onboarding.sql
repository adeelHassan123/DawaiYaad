-- Pharmacy onboarding: explicit submission, resubmission after "more info", live status updates.

-- The row is created as soon as shop details are saved (documents need its id), so status
-- 'pending' alone can't tell a finished application from a half-filled one.
alter table public.pharmacies add column submitted_at timestamptz;

create index pharmacies_submitted_at_idx on public.pharmacies (submitted_at);

create function public.submit_pharmacy()
returns public.pharmacies
language plpgsql
security definer
set search_path = ''
as $$
declare
  ph public.pharmacies;
  doc_count integer;
begin
  select * into ph from public.pharmacies where owner_id = auth.uid() for update;
  if not found then
    raise exception 'No pharmacy is registered for this account' using errcode = 'P0002';
  end if;
  if ph.status <> 'pending' then
    raise exception 'This pharmacy is already %', ph.status using errcode = '42501';
  end if;
  if coalesce(trim(ph.ntn), '') = '' then
    raise exception 'NTN number is required' using errcode = '23514';
  end if;

  select count(distinct type) into doc_count
  from public.pharmacy_documents where pharmacy_id = ph.id;
  if doc_count < 4 then
    raise exception 'All four documents are required' using errcode = '23514';
  end if;

  update public.pharmacies
  set submitted_at = coalesce(submitted_at, now())
  where id = ph.id
  returning * into ph;
  return ph;
end;
$$;

-- Only moves the caller's own pharmacy, and only from info_requested back to pending.
create function public.resubmit_pharmacy()
returns public.pharmacies
language plpgsql
security definer
set search_path = ''
as $$
declare
  ph public.pharmacies;
  doc_count integer;
begin
  select * into ph from public.pharmacies where owner_id = auth.uid() for update;
  if not found then
    raise exception 'No pharmacy is registered for this account' using errcode = 'P0002';
  end if;
  if ph.status <> 'info_requested' then
    raise exception 'Only applications that need more information can be resubmitted'
      using errcode = '42501';
  end if;
  if coalesce(trim(ph.ntn), '') = '' then
    raise exception 'NTN number is required' using errcode = '23514';
  end if;

  select count(distinct type) into doc_count
  from public.pharmacy_documents where pharmacy_id = ph.id;
  if doc_count < 4 then
    raise exception 'All four documents are required' using errcode = '23514';
  end if;

  update public.pharmacies
  set status = 'pending', submitted_at = now()
  where id = ph.id
  returning * into ph;
  return ph;
end;
$$;

revoke execute on function public.submit_pharmacy() from public, anon;
revoke execute on function public.resubmit_pharmacy() from public, anon;
grant execute on function public.submit_pharmacy() to authenticated;
grant execute on function public.resubmit_pharmacy() to authenticated;

-- Document uploads upsert uploaded_at; the init migration only allowed it on update.
grant insert (uploaded_at) on public.pharmacy_documents to authenticated;

alter publication supabase_realtime add table public.pharmacies;
