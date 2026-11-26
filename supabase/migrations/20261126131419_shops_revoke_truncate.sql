-- PS-123: the foundation migration left Supabase's default TRUNCATE, REFERENCES and
-- TRIGGER grants on shops and shop_members. TRUNCATE ignores RLS, so a signed-in user
-- could empty either table; emptying shop_members would lock every user out of their
-- shop. The app never needs any of the three.
revoke truncate, references, trigger on public.shops, public.shop_members from authenticated, anon;
