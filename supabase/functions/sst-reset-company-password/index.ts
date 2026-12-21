import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { type CompanyLogin, decideCompanyLogin, findAccountByEmail, hasProtectedRole } from './accountLookup.ts';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ResetRequest {
  company_id: string;
  send_email?: boolean;
}

function generateTempPassword(companyName: string): string {
  const clean = companyName.replace(/[^a-zA-Z]/g, '').substring(0, 8);
  const capitalized = clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase() || 'Empresa';
  return `${capitalized}2026!`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !supabaseServiceKey) throw new Error('Configuração do serviço indisponível.');

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 401 }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 401 }
      );
    }

    const { company_id, send_email }: ResetRequest = await req.json();
    if (!company_id) {
      return new Response(
        JSON.stringify({ success: false, error: 'company_id é obrigatório' }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
      );
    }

    // Authorize: caller must be admin OR the SST manager assigned to this company
    const { data: rolesData } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id);

    const roles = (rolesData || []).map((r: any) => r.role);
    const isAdmin = roles.includes('admin');
    const isSst = roles.includes('sst');

    let authorized = isAdmin;
    if (!authorized && isSst) {
      // Find SST manager id for this user
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('sst_manager_id')
        .eq('id', user.id)
        .maybeSingle();

      if (profile?.sst_manager_id) {
        const { data: assignment } = await supabaseAdmin
          .from('company_sst_assignments')
          .select('id')
          .eq('company_id', company_id)
          .eq('sst_manager_id', profile.sst_manager_id)
          .maybeSingle();
        authorized = !!assignment;
      }
    }

    if (!authorized) {
      return new Response(
        JSON.stringify({ success: false, error: 'Acesso negado a esta empresa.' }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 403 }
      );
    }

    // Get company
    const { data: company, error: companyError } = await supabaseAdmin
      .from('companies')
      .select('id, name, cnpj, email')
      .eq('id', company_id)
      .single();

    if (companyError || !company) {
      return new Response(
        JSON.stringify({ success: false, error: 'Empresa não encontrada.' }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 404 }
      );
    }

    // Users with SST/admin/sales roles are never treated as the company login:
    // resetting them would lock the SST manager (or a collaborator) out of their own account.
    const isPrivileged = async (uid: string) => {
      const { data, error } = await supabaseAdmin.from('user_roles').select('role').eq('user_id', uid);
      if (error) throw error;
      return hasProtectedRole((data || []).map((r: any) => r.role));
    };

    // Non-protected logins already linked to the company (profile or multi-company link).
    const { data: profileMatches, error: profileErr } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('company_id', company_id);
    if (profileErr) throw profileErr;
    const { data: ucMatches, error: ucErr } = await supabaseAdmin
      .from('user_companies')
      .select('user_id')
      .eq('company_id', company_id);
    if (ucErr) throw ucErr;
    const candidates = [...new Set([
      ...(profileMatches || []).map((p: any) => p.id as string),
      ...(ucMatches || []).map((u: any) => u.user_id as string),
    ])];

    const logins: CompanyLogin[] = [];
    for (const cid of candidates) {
      if (await isPrivileged(cid)) continue;
      const { data: authData } = await supabaseAdmin.auth.admin.getUserById(cid);
      const loginEmail = authData?.user?.email;
      if (!loginEmail) continue;
      const { data: prof } = await supabaseAdmin.from('profiles').select('company_id').eq('id', cid).maybeSingle();
      const { data: links, error: linksErr } = await supabaseAdmin.from('user_companies').select('company_id').eq('user_id', cid);
      if (linksErr) throw linksErr;
      const shared = (!!prof?.company_id && prof.company_id !== company_id)
        || (links || []).some((l: any) => l.company_id !== company_id);
      logins.push({ id: cid, email: loginEmail, shared });
    }

    const companyEmail = (company as any).email?.toString().trim().toLowerCase() || null;
    const emailAlreadyLinked = !!companyEmail && logins.some(l => l.email.toLowerCase() === companyEmail);

    let existing: { id: string; protectedRole: boolean } | null = null;
    if (companyEmail && !emailAlreadyLinked) {
      const account = await findAccountByEmail(
        options => supabaseAdmin.auth.admin.listUsers(options),
        companyEmail,
      );
      if (account) existing = { id: account.id, protectedRole: await isPrivileged(account.id) };
    }

    const decision = decideCompanyLogin({ companyEmail, logins, existing });
    const tempPassword = generateTempPassword(company.name);
    const fail = (error: string, status = 400) => new Response(
      JSON.stringify({ success: false, error }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status },
    );

    if (decision.action === 'missing_email') {
      return fail('Empresa sem email cadastrado. Edite a empresa e adicione um email antes de resetar a senha.');
    }
    if (decision.action === 'blocked_protected') {
      return fail('O e-mail desta empresa já é usado como login de gestora SST ou colaborador. Edite a empresa e informe outro e-mail antes de gerar o acesso.');
    }

    let userId: string;
    let email: string;
    let notice: string | null = null;

    if (decision.action === 'create') {
      const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email: decision.email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: { full_name: company.name },
      });
      if (createErr) throw createErr;
      if (!created.user?.email) throw new Error('Não foi possível criar o acesso da empresa.');
      userId = created.user.id;
      email = created.user.email;
      if (logins.length) {
        notice = `Um novo acesso foi criado para ${email}. O acesso anterior (${logins[0].email}) continua ativo porque também é usado em outras empresas ou por outras pessoas.`;
      }
    } else {
      userId = decision.userId;
      const { data: authUserData, error: getUserErr } = await supabaseAdmin.auth.admin.getUserById(userId);
      if (getUserErr || !authUserData?.user?.email) return fail('Email do usuário não encontrado.', 404);
      const changeTo = decision.action === 'change_email' ? decision.email : null;
      const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        ...(changeTo ? { email: changeTo } : {}),
        password: tempPassword,
        email_confirm: true,
      });
      if (updateErr) throw updateErr;
      email = changeTo || authUserData.user.email;
      if (changeTo) notice = `O e-mail de acesso foi atualizado de ${authUserData.user.email} para ${changeTo}.`;
      if (decision.action === 'reset' && decision.keptOldEmail) {
        notice = `O e-mail cadastrado na empresa (${companyEmail}) já é o login de uma gestora ou colaborador, então o acesso continua em ${email}. Para trocar, informe outro e-mail no cadastro da empresa.`;
      }
      if (decision.action === 'adopt' && logins.length) {
        notice = `O acesso passou a ser ${email}. O acesso anterior (${logins[0].email}) continua ativo.`;
      }
    }

    if (decision.action === 'create' || decision.action === 'adopt') {
      // Link the login to this company without touching what it already has.
      const { data: currentProfile } = await supabaseAdmin
        .from('profiles')
        .select('company_id, full_name')
        .eq('id', userId)
        .maybeSingle();
      const { error: profErr } = await supabaseAdmin.from('profiles').upsert({
        id: userId,
        full_name: currentProfile?.full_name || company.name,
        company_id: currentProfile?.company_id || company_id,
        must_change_password: true,
      }, { onConflict: 'id' });
      if (profErr) throw profErr;

      if (currentProfile?.company_id && currentProfile.company_id !== company_id) {
        const { error: linkErr } = await supabaseAdmin.from('user_companies').upsert([
          { user_id: userId, company_id: currentProfile.company_id, is_default: true },
          { user_id: userId, company_id, is_default: false },
        ], { onConflict: 'user_id,company_id', ignoreDuplicates: true });
        if (linkErr) throw linkErr;
      }

      const { data: companyRole } = await supabaseAdmin
        .from('user_roles').select('id').eq('user_id', userId).eq('role', 'company').limit(1);
      if (!companyRole?.length) {
        const { error: roleErr } = await supabaseAdmin.from('user_roles').insert({ user_id: userId, role: 'company' });
        if (roleErr) throw roleErr;
      }
    }

    await supabaseAdmin
      .from('profiles')
      .update({ must_change_password: true })
      .eq('id', userId);

    // Get all related companies (multi-company access)
    const { data: userCompanies } = await supabaseAdmin
      .from('user_companies')
      .select('company_id')
      .eq('user_id', userId);

    const companyIds = new Set<string>([company_id]);
    (userCompanies || []).forEach((uc: any) => companyIds.add(uc.company_id));

    const { data: relatedCompanies } = await supabaseAdmin
      .from('companies')
      .select('name, cnpj')
      .in('id', Array.from(companyIds));

    // Optionally send credentials by email via Resend
    let emailSent = false;
    if (send_email && email) {
      try {
        const resendKey = Deno.env.get('RESEND_API_KEY');
        const lovableKey = Deno.env.get('LOVABLE_API_KEY');
        if (resendKey && lovableKey) {
          const loginUrl = `${supabaseUrl.replace('.supabase.co', '')}`; // not used; we link to app
          const appUrl = Deno.env.get('APP_PUBLIC_URL') || 'https://srsms.com.br';
          const html = `
            <div style="font-family: Arial, sans-serif; max-width: 560px; margin:0 auto; padding:24px; color:#111;">
              <h2 style="color:#16a34a;">Acesso ao seu painel — Ouvidoria Smart</h2>
              <p>Olá, <strong>${company.name}</strong>!</p>
              <p>Seu acesso foi gerado/atualizado. Use as credenciais abaixo para entrar:</p>
              <p><strong>E-mail:</strong> ${email}<br/>
                 <strong>Senha temporária:</strong> <code style="background:#f3f4f6;padding:4px 8px;border-radius:4px;">${tempPassword}</code></p>
              <p>Você será solicitado a definir uma nova senha no primeiro acesso.</p>
              <p><a href="${appUrl}/auth" style="display:inline-block;background:#16a34a;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;">Entrar agora</a></p>
              <p style="font-size:12px;color:#666;margin-top:24px;">Se você não esperava este e-mail, ignore.</p>
            </div>`;
          const r = await fetch('https://connector-gateway.lovable.dev/resend/emails', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${lovableKey}`, 'X-Connection-Api-Key': resendKey, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              from: 'Sr. SMS <noreply@soia.app.br>',
              to: [email],
              subject: 'Seus dados de acesso — Ouvidoria Smart',
              html,
            }),
          });
          emailSent = r.ok;
          if (!r.ok) console.error('Resend error:', await r.text());
        }
      } catch (e) {
        console.error('Email send failed:', e);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        email,
        tempPassword,
        emailSent,
        notice,
        relatedCompanies: relatedCompanies || [{ name: company.name, cnpj: company.cnpj }],
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error: any) {
    console.error('sst-reset-company-password error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error?.message || 'Erro interno.' }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
