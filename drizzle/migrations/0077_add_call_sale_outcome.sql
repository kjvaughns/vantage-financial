ALTER TABLE public.call_reviews ADD COLUMN sale_outcome text;

ALTER TABLE public.call_reviews
  ADD CONSTRAINT call_reviews_sale_outcome_check
  CHECK (sale_outcome IS NULL OR sale_outcome IN ('sale', 'no_sale'));