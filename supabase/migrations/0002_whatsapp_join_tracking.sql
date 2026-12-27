-- Track whether a registrant clicked the public General Enquiries WhatsApp link.
-- This does not confirm that WhatsApp membership was completed.
alter table public.registrations
  add column if not exists whatsapp_joined_at timestamptz;
