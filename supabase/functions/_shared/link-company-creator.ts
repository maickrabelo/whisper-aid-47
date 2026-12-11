// Vínculo automático de quem cadastra a empresa.
// A chave seletora da visão da empresa lê public.user_companies; sem esta linha,
// a gestora que acabou de cadastrar a empresa não a vê na própria lista e
// não consegue se convidar (o convite exige já pertencer à empresa).

export interface CompanyLinkResult {
  linked: boolean;
  error?: string;
}

export async function ensureCreatorCompanyAccess(
  admin: any,
  userId: string | null | undefined,
  companyId: string | null | undefined,
): Promise<CompanyLinkResult> {
  if (!userId || !companyId) {
    return { linked: false, error: 'Usuário ou empresa não informados.' };
  }

  const { data, error } = await admin
    .from('user_companies')
    .select('id')
    .eq('user_id', userId)
    .eq('company_id', companyId)
    .maybeSingle();

  if (error) return { linked: false, error: error.message };
  if (data) return { linked: false };

  const { error: insertError } = await admin
    .from('user_companies')
    .insert({ user_id: userId, company_id: companyId, is_default: false });

  if (insertError) return { linked: false, error: insertError.message };
  return { linked: true };
}
