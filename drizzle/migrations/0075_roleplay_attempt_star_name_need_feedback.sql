ALTER TABLE public.training_roleplay_attempts
  ADD COLUMN starred boolean NOT NULL DEFAULT false,
  ADD COLUMN custom_name text CHECK (custom_name IS NULL OR char_length(custom_name) BETWEEN 1 AND 80),
  ADD COLUMN need_feedback jsonb;
CREATE INDEX training_roleplay_attempts_starred_idx ON public.training_roleplay_attempts (profile_id, created_at DESC) WHERE starred;