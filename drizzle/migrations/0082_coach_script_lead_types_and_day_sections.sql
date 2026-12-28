ALTER TABLE public.coach_reference_scripts
  ADD COLUMN lead_type text CHECK (lead_type IN ('veteran', 'final_expense'));
COMMENT ON COLUMN public.coach_reference_scripts.lead_type IS 'Which leads this script is for; NULL applies to every call.';
UPDATE public.coach_reference_scripts SET lead_type = 'veteran' WHERE title ~* '\mvet';

ALTER TABLE public.training_days
  ADD COLUMN expected_sections text[] CHECK (expected_sections <@ ARRAY['intro','needs_analysis','medical','social','bank','close']::text[]);
COMMENT ON COLUMN public.training_days.expected_sections IS 'Call sections this day''s homework covers; NULL or empty means the full call.';
UPDATE public.training_days SET expected_sections = ARRAY['intro','needs_analysis'] WHERE slug = 'monday';
UPDATE public.training_days SET expected_sections = ARRAY['intro','needs_analysis','medical','social'] WHERE slug = 'tuesday';