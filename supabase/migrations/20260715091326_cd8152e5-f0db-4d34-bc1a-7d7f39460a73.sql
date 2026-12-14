
CREATE TABLE public.signups (
  id TEXT PRIMARY KEY,
  township TEXT NOT NULL,
  school TEXT NOT NULL,
  name TEXT NOT NULL,
  title TEXT NOT NULL,
  email TEXT DEFAULT '',
  signup_time TEXT NOT NULL,
  signin_time TEXT DEFAULT '',
  signout_time TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.signups TO anon, authenticated;
GRANT ALL ON public.signups TO service_role;
ALTER TABLE public.signups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read signups" ON public.signups FOR SELECT USING (true);
CREATE POLICY "Public insert signups" ON public.signups FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update signups" ON public.signups FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "Public delete signups" ON public.signups FOR DELETE USING (true);

CREATE TABLE public.system_settings (
  key TEXT PRIMARY KEY,
  value BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.system_settings TO anon, authenticated;
GRANT ALL ON public.system_settings TO service_role;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read settings" ON public.system_settings FOR SELECT USING (true);
CREATE POLICY "Public upsert settings" ON public.system_settings FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update settings" ON public.system_settings FOR UPDATE USING (true) WITH CHECK (true);

INSERT INTO public.system_settings (key, value) VALUES ('signup_open', true), ('checkin_open', true)
ON CONFLICT (key) DO NOTHING;

ALTER PUBLICATION supabase_realtime ADD TABLE public.signups;
ALTER PUBLICATION supabase_realtime ADD TABLE public.system_settings;
