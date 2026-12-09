CREATE TABLE public.compliance_checklist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  guidance text NOT NULL DEFAULT '',
  required boolean NOT NULL DEFAULT true,
  sort integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.compliance_checklist_items TO authenticated;
GRANT ALL ON public.compliance_checklist_items TO service_role;
ALTER TABLE public.compliance_checklist_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "signed-in read checklist" ON public.compliance_checklist_items FOR SELECT TO authenticated USING (true);
CREATE POLICY "admins insert checklist" ON public.compliance_checklist_items FOR INSERT TO authenticated WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "admins update checklist" ON public.compliance_checklist_items FOR UPDATE TO authenticated USING ((select public.is_admin((select auth.uid())))) WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "admins delete checklist" ON public.compliance_checklist_items FOR DELETE TO authenticated USING ((select public.is_admin((select auth.uid()))));

INSERT INTO public.compliance_checklist_items (label, guidance, required, sort) VALUES
 ('Recorded-line disclosure', 'Agent tells the client the call is being recorded.', true, 1),
 ('Agent name and licensed-agent identification', 'Agent states their name and that they are a licensed insurance agent.', true, 2),
 ('Client identity and date of birth confirmed', 'Client confirms full name and date of birth.', true, 3),
 ('Health questions read word for word', 'Every health question is read aloud and the client answers directly.', true, 4),
 ('Replacement question asked', 'Agent asks whether this policy replaces or changes existing coverage.', true, 5),
 ('Premium, coverage and carrier recapped', 'Agent recaps the monthly premium, coverage amount and carrier.', true, 6),
 ('Bank draft authorization and draft date', 'Client authorizes the bank draft and confirms the draft date.', true, 7),
 ('Client consent / no pressure', 'Client agrees freely; agent confirms they understand and want to proceed.', false, 8);

CREATE TABLE public.sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_profile_id uuid NOT NULL,
  client_name text NOT NULL,
  client_state text NOT NULL,
  sold_on date NOT NULL,
  carrier_id uuid REFERENCES public.carriers(id) ON DELETE SET NULL,
  monthly_premium numeric(10,2),
  notes text,
  drive_url text,
  storage_path text,
  mime_type text,
  status text NOT NULL DEFAULT 'processing',
  status_error text,
  transcript_job_id text,
  transcript_text text,
  transcript_segments jsonb,
  compliance_results jsonb,
  compliance_summary text,
  score integer,
  score_band text,
  review_status text NOT NULL DEFAULT 'new',
  review_note text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sales_status_chk CHECK (status IN ('processing','transcribed','scored','failed')),
  CONSTRAINT sales_review_chk CHECK (review_status IN ('new','reviewed','flagged')),
  CONSTRAINT sales_has_recording CHECK (drive_url IS NOT NULL OR storage_path IS NOT NULL)
);
CREATE INDEX sales_agent_idx ON public.sales (agent_profile_id, sold_on DESC);
CREATE INDEX sales_carrier_idx ON public.sales (carrier_id);
CREATE INDEX sales_created_idx ON public.sales (created_at DESC);
GRANT SELECT, INSERT ON public.sales TO authenticated;
GRANT ALL ON public.sales TO service_role;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own, team or all as admin" ON public.sales FOR SELECT TO authenticated USING (
  agent_profile_id = (select auth.uid())
  OR (select public.is_admin((select auth.uid())))
  OR public.is_descendant((select auth.uid()), agent_profile_id)
);
CREATE POLICY "agents log their own sales" ON public.sales FOR INSERT TO authenticated WITH CHECK (
  agent_profile_id = (select auth.uid()) AND status = 'processing' AND review_status = 'new'
  AND score IS NULL AND compliance_results IS NULL AND reviewed_by IS NULL
);
CREATE TRIGGER sales_touch BEFORE UPDATE ON public.sales FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE POLICY "agents upload own sales recordings" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'sales-recordings' AND (storage.foldername(name))[1] = (select auth.uid())::text);