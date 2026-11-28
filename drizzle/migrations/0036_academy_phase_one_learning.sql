CREATE TABLE public.academy_learning_state (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 profile_id uuid NOT NULL,
 target_type text NOT NULL CHECK (target_type IN ('day','lesson')),
 target_id uuid NOT NULL,
 notes jsonb NOT NULL DEFAULT '[]'::jsonb,
 position_ms integer NOT NULL DEFAULT 0 CHECK (position_ms >= 0),
 completed_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(profile_id,target_type,target_id)
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.academy_learning_state TO authenticated;
GRANT ALL ON public.academy_learning_state TO service_role;
ALTER TABLE public.academy_learning_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY learning_owner_select ON public.academy_learning_state FOR SELECT TO authenticated USING (profile_id=(select auth.uid()));
CREATE POLICY learning_owner_insert ON public.academy_learning_state FOR INSERT TO authenticated WITH CHECK (profile_id=(select auth.uid()));
CREATE POLICY learning_owner_update ON public.academy_learning_state FOR UPDATE TO authenticated USING (profile_id=(select auth.uid())) WITH CHECK (profile_id=(select auth.uid()));
CREATE POLICY learning_owner_delete ON public.academy_learning_state FOR DELETE TO authenticated USING (profile_id=(select auth.uid()));
CREATE INDEX academy_learning_target_idx ON public.academy_learning_state(target_id);

CREATE TABLE public.training_day_quizzes (
 day_id uuid PRIMARY KEY REFERENCES public.training_days(id) ON DELETE CASCADE,
 questions jsonb NOT NULL DEFAULT '[]'::jsonb,
 revision integer NOT NULL DEFAULT 1,
 is_published boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.training_day_quizzes TO authenticated;
GRANT ALL ON public.training_day_quizzes TO service_role;
ALTER TABLE public.training_day_quizzes ENABLE ROW LEVEL SECURITY;
CREATE POLICY quiz_editor_select ON public.training_day_quizzes FOR SELECT TO authenticated USING ((select public.academy_can_manage((select auth.uid()))));
CREATE POLICY quiz_editor_insert ON public.training_day_quizzes FOR INSERT TO authenticated WITH CHECK ((select public.academy_can_manage((select auth.uid()))));
CREATE POLICY quiz_editor_update ON public.training_day_quizzes FOR UPDATE TO authenticated USING ((select public.academy_can_manage((select auth.uid())))) WITH CHECK ((select public.academy_can_manage((select auth.uid()))));
CREATE POLICY quiz_editor_delete ON public.training_day_quizzes FOR DELETE TO authenticated USING ((select public.academy_can_manage((select auth.uid()))));

CREATE TABLE public.training_quiz_attempts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 profile_id uuid NOT NULL,
 day_id uuid NOT NULL REFERENCES public.training_days(id) ON DELETE CASCADE,
 revision integer NOT NULL,
 score integer NOT NULL CHECK(score BETWEEN 0 AND 100),
 passed boolean NOT NULL,
 results jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.training_quiz_attempts TO authenticated;
GRANT ALL ON public.training_quiz_attempts TO service_role;
ALTER TABLE public.training_quiz_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY quiz_attempt_read ON public.training_quiz_attempts FOR SELECT TO authenticated USING (profile_id=(select auth.uid()) OR (select public.is_training_reviewer((select auth.uid()))) OR public.can_access_user((select auth.uid()),profile_id));
CREATE INDEX training_quiz_attempts_profile_day_idx ON public.training_quiz_attempts(profile_id,day_id,created_at DESC);
CREATE INDEX training_quiz_attempts_day_idx ON public.training_quiz_attempts(day_id);

CREATE FUNCTION public.save_training_day_quiz(_day_id uuid,_questions jsonb,_published boolean) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NOT public.academy_can_manage(auth.uid()) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF jsonb_typeof(_questions)<>'array' OR jsonb_array_length(_questions)>10 OR (_published AND jsonb_array_length(_questions)<5) THEN RAISE EXCEPTION 'Published quizzes require 5 to 10 questions'; END IF;
 INSERT INTO public.training_day_quizzes(day_id,questions,is_published) VALUES(_day_id,_questions,_published)
 ON CONFLICT(day_id) DO UPDATE SET questions=EXCLUDED.questions,is_published=EXCLUDED.is_published,revision=training_day_quizzes.revision+1,updated_at=now();
END; $$;
REVOKE EXECUTE ON FUNCTION public.save_training_day_quiz(uuid,jsonb,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_training_day_quiz(uuid,jsonb,boolean) TO authenticated,service_role;

INSERT INTO public.training_day_quizzes(day_id,is_published,questions) SELECT id,true,'[
 {"id":"intro-1","question":"What should you establish before moving into needs analysis?","options":["The prospect’s identity and existing coverage situation","Bank account details","A guaranteed approval","The draft date"],"correctIndex":0,"explanation":"The introduction confirms who you are speaking with and whether coverage is already in place."},
 {"id":"intro-2","question":"What does the question about what stopped the client previously uncover?","options":["The preferred carrier","The barrier that kept them from moving forward","A routing number","Their medication list"],"correctIndex":1,"explanation":"This identifies the earlier obstacle so you can address the client’s actual concern."},
 {"id":"intro-3","question":"Why ask who should receive the payout?","options":["To skip medical questions","To choose a payment method","To connect coverage to the person the client wants to protect","To promise immediate coverage"],"correctIndex":2,"explanation":"The beneficiary connects the coverage decision to the client’s personal reason for buying."},
 {"id":"intro-4","question":"After a client explains their reason for coverage, what is the best next step?","options":["Ignore the reason and pitch price","Repeat their need and confirm you understood","Ask for their bank immediately","Change the subject"],"correctIndex":1,"explanation":"Reflecting their need and previous obstacle confirms understanding before moving forward."},
 {"id":"intro-5","question":"Which two situations should Monday’s practice cover?","options":["Bank transfer and card payment","Clients with coverage and without coverage","Approved and declined applications only","Two closing techniques only"],"correctIndex":1,"explanation":"Practice both existing-coverage and no-coverage branches of the needs analysis."}
]'::jsonb FROM public.training_days WHERE slug='monday';
INSERT INTO public.training_day_quizzes(day_id,is_published,questions) SELECT id,true,'[
 {"id":"medical-1","question":"What should the medical questions help you understand?","options":["The client’s health and medications for suitable coverage","Their favorite sport only","The agent’s commission","A guaranteed approval date"],"correctIndex":0,"explanation":"Medical discovery collects the health information needed for coverage suitability and underwriting."},
 {"id":"medical-2","question":"What tone should you use during the Social section?","options":["Rushed and impatient","Slow and calm","Loud and confrontational","Distracted"],"correctIndex":1,"explanation":"The Gold Standard explicitly calls for a slow and calm Social section."},
 {"id":"medical-3","question":"After asking about listed conditions, what else should you ask?","options":["Nothing else","Only the client’s bank","Medications and conditions not yet covered","Only the beneficiary’s occupation"],"correctIndex":2,"explanation":"The medical section ends by checking for medications or health conditions not already covered."},
 {"id":"medical-4","question":"What is a contingent beneficiary?","options":["The insurance agent","The person second in line behind the primary beneficiary","The carrier’s underwriter","The bank manager"],"correctIndex":1,"explanation":"The beneficiary section identifies a primary beneficiary and a second-in-line contingent beneficiary."},
 {"id":"medical-5","question":"What should Tuesday’s roleplay include?","options":["Only the close","Only price objections","Intro, needs analysis, medical and Social","Only the introduction"],"correctIndex":2,"explanation":"Tuesday builds on Monday by adding the medical and Social sections."}
]'::jsonb FROM public.training_days WHERE slug='tuesday';
INSERT INTO public.training_day_quizzes(day_id,is_published,questions) SELECT id,true,'[
 {"id":"full-1","question":"What should a full presentation include?","options":["Only the price pitch","Every section from introduction through solidification","Only medical questions","Only objections"],"correctIndex":1,"explanation":"Wednesday practice runs the presentation from start to finish, including solidification."},
 {"id":"full-2","question":"What should you confirm before moving ahead with a coverage option?","options":["That the amount and premium are understood and affordable","That the client never asks questions","That approval is guaranteed","That coverage is free"],"correctIndex":0,"explanation":"The script confirms the coverage amount, price and affordability with the client."},
 {"id":"full-3","question":"What comes between the price discussion and requesting bank details in the script?","options":["Ending the call","Building more rapport","Skipping the application","Promising approval"],"correctIndex":1,"explanation":"The Gold Standard says to build more rapport and not request banking directly after pitching price."},
 {"id":"full-4","question":"Why confirm an appropriate draft date with the client?","options":["To choose a day aligned with the client’s finances","To avoid explaining the premium","To change the beneficiary","To skip underwriting"],"correctIndex":0,"explanation":"Draft-date planning should reflect when the client receives income and can maintain the premium."},
 {"id":"full-5","question":"What is a key purpose of solidification?","options":["Introduce an unrelated product","Confirm next steps, affordability and how to reach the agent","Collect the same information again without explanation","Promise a payout before approval"],"correctIndex":1,"explanation":"Solidification confirms the application’s next steps, sustainable affordability and ongoing contact."}
]'::jsonb FROM public.training_days WHERE slug='wednesday';
INSERT INTO public.training_day_quizzes(day_id,is_published,questions) SELECT id,true,'[
 {"id":"objection-1","question":"What should you do first when a prospect raises a concern?","options":["Talk over them","Understand the concern before responding","End the call immediately","Ignore it"],"correctIndex":1,"explanation":"An objection should be understood so your response addresses the actual concern."},
 {"id":"objection-2","question":"If a recommended premium is too high, what should you prioritize?","options":["A sustainable, affordable coverage option","The highest premium regardless of budget","Avoiding any discussion","Guaranteed approval"],"correctIndex":0,"explanation":"The script steps down coverage when necessary and checks that the premium is affordable."},
 {"id":"objection-3","question":"What makes Thursday’s practice different from Wednesday’s?","options":["It skips needs analysis","It includes realistic objections in the full presentation","It only covers medical","It omits solidification"],"correctIndex":1,"explanation":"Thursday adds objection handling to the complete presentation."},
 {"id":"objection-4","question":"How should you reconnect an objection response to the client’s needs?","options":["Use their own reason for protecting their beneficiary","Discuss only your sales target","Use an unrelated example","Change their beneficiary without consent"],"correctIndex":0,"explanation":"Return to the client’s expressed need rather than relying on a generic pitch."},
 {"id":"objection-5","question":"Who makes the final release decision?","options":["The agent choosing their score","The AI score alone","An authorized training coach","The prospect persona"],"correctIndex":2,"explanation":"AI feedback assists training; an authorized coach retains final authority over release."}
]'::jsonb FROM public.training_days WHERE slug='thursday';