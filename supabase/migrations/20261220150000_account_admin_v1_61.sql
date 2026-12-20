-- Kiel by Night · Kontoverwaltung (v1.61)
-- Die Edge Function account-admin legt mit dem service_role-Schlüssel das Profil zu einem neuen Konto an.
-- In diesem Projekt bekommt service_role neue Rechte nicht automatisch (siehe 20261020120400).
grant select, insert on public.profiles to service_role;
