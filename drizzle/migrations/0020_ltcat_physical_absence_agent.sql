INSERT INTO public.occupational_agents (internal_code, name, category, description, synonyms, active)
SELECT 'FIS_AUSENCIA_ANEXO_IV', 'Ausência de agentes físicos do Anexo IV', 'PHYSICAL', 'Registro declaratório de ausência de agentes físicos do Anexo IV do Decreto 3.048/1999.', '{}', true
WHERE NOT EXISTS (SELECT 1 FROM public.occupational_agents WHERE internal_code = 'FIS_AUSENCIA_ANEXO_IV');