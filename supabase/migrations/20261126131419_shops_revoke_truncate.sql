-- PS-123: the foundation migration left Supabase's default TRUNCATE, REFERENCES and
-- TRIGGER grants on shops. TRUNCATE ignores RLS, so a signed-in user could empty the
-- table. The app never needs any of the three.
revoke truncate, references, trigger on public.shops from authenticated, anon;
