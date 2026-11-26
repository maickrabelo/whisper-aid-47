DROP POLICY IF EXISTS "Public can view invitation by token" ON public.sector_viewer_invitations;

CREATE OR REPLACE FUNCTION public.get_sector_invitation_by_token(_token text)
RETURNS SETOF public.sector_viewer_invitations
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT * FROM public.sector_viewer_invitations WHERE token = _token AND _token IS NOT NULL AND length(_token) >= 16 LIMIT 1
$$;
GRANT EXECUTE ON FUNCTION public.get_sector_invitation_by_token(text) TO anon, authenticated;

DROP POLICY IF EXISTS "Manage cycles follows survey" ON public.pulse_survey_cycles;
CREATE POLICY "Manage cycles follows survey" ON public.pulse_survey_cycles FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM pulse_surveys ps WHERE ps.id = pulse_survey_cycles.pulse_survey_id AND (has_role(auth.uid(),'admin'::app_role) OR user_in_company(auth.uid(), ps.company_id) OR EXISTS (SELECT 1 FROM company_sst_assignments csa WHERE csa.company_id = ps.company_id AND user_in_sst_manager(auth.uid(), csa.sst_manager_id)))))
WITH CHECK (EXISTS (SELECT 1 FROM pulse_surveys ps WHERE ps.id = pulse_survey_cycles.pulse_survey_id AND (has_role(auth.uid(),'admin'::app_role) OR user_in_company(auth.uid(), ps.company_id) OR EXISTS (SELECT 1 FROM company_sst_assignments csa WHERE csa.company_id = ps.company_id AND user_in_sst_manager(auth.uid(), csa.sst_manager_id)))));