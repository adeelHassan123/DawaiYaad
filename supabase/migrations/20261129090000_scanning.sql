-- Scanning: richer prescription items, and patient edits limited to unsent prescriptions.

alter table public.prescription_items
  add column dose_note text,
  add column as_needed boolean not null default false;

-- Column grants from the init migration don't cover new columns.
grant insert (dose_note, as_needed) on public.prescription_items to authenticated;
grant update (dose_note, as_needed) on public.prescription_items to authenticated;

-- Patients edit items only while the prescription is still 'scanned' (before it is sent),
-- or 'active' when they skipped verification. Once sent, only the pharmacist's reply changes it.
drop policy "prescription_items: patient inserts while unverified" on public.prescription_items;
drop policy "prescription_items: patient updates while unverified" on public.prescription_items;
drop policy "prescription_items: patient deletes while unverified" on public.prescription_items;

create function public.patient_can_edit_items(rx uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.prescriptions p
    where p.id = rx
      and p.patient_id = auth.uid()
      and p.verified_by_pharmacy_id is null
      and p.status in ('scanned', 'active')
  );
$$;

revoke execute on function public.patient_can_edit_items(uuid) from public, anon;
grant execute on function public.patient_can_edit_items(uuid) to authenticated;

create policy "prescription_items: patient inserts while editable"
  on public.prescription_items for insert to authenticated
  with check (public.patient_can_edit_items(prescription_id));

create policy "prescription_items: patient updates while editable"
  on public.prescription_items for update to authenticated
  using (public.patient_can_edit_items(prescription_id))
  with check (public.patient_can_edit_items(prescription_id));

create policy "prescription_items: patient deletes while editable"
  on public.prescription_items for delete to authenticated
  using (public.patient_can_edit_items(prescription_id));

-- Edge Functions call these with the service role.
grant execute on function public.match_medicine(text) to service_role;
grant execute on function public.nearby_pharmacies(double precision, double precision, double precision)
  to service_role;
