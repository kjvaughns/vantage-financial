INSERT INTO public.positions (key,label,short_code,percent_label,rank,grants_team_access,checklist) VALUES
('agency_owner','Agency Owner','AO',NULL,9,true,'{}')
ON CONFLICT (key) DO UPDATE
  SET label = EXCLUDED.label,
      short_code = EXCLUDED.short_code,
      percent_label = EXCLUDED.percent_label,
      rank = EXCLUDED.rank,
      grants_team_access = EXCLUDED.grants_team_access,
      checklist = EXCLUDED.checklist;

UPDATE public.profiles
SET position_key = 'agency_owner'
WHERE id = 'e85b0274-0fcc-49ed-a62a-b1bb6ed47c18';