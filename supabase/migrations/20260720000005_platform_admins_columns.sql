-- Align platform_admins with expected schema (safe if already applied)

ALTER TABLE public.platform_admins
  ADD COLUMN IF NOT EXISTS full_name TEXT;

ALTER TABLE public.platform_admins
  ADD COLUMN IF NOT EXISTS notes TEXT;
