ALTER TABLE public.dialer_requests ADD COLUMN IF NOT EXISTS account_action text, ADD COLUMN IF NOT EXISTS account_action_at timestamptz;
COMMENT ON COLUMN public.dialer_requests.account_action IS 'Last admin/sheet account action: pause, resume or terminate';
CREATE INDEX IF NOT EXISTS dialer_requests_account_action_at_idx ON public.dialer_requests (account_action_at);