interface Account {
  id: string;
  email?: string;
}

interface UserPage {
  data: { users: Account[] } | null;
  error: { message: string } | null;
}

/** Search all Auth pages, not just the default first 50 accounts. */
export async function findAccountByEmail(
  listUsers: (options: { page: number; perPage: number }) => Promise<UserPage>,
  email: string,
): Promise<Account | null> {
  const normalizedEmail = email.trim().toLowerCase();
  const perPage = 1000;
  for (let page = 1; ; page++) {
    const { data, error } = await listUsers({ page, perPage });
    if (error) throw new Error(error.message);
    if (!data) throw new Error('Não foi possível consultar as contas existentes. Tente novamente.');
    const account = data.users.find(candidate => candidate.email?.toLowerCase() === normalizedEmail);
    if (account) return account;
    if (data.users.length < perPage) return null;
  }
}

export function hasProtectedRole(roles: string[]): boolean {
  return roles.some(role => ['sst', 'admin', 'sales'].includes(role));
}

export interface CompanyLogin {
  id: string;
  email: string;
  /** The login also opens other companies, so its e-mail cannot be changed for this one. */
  shared: boolean;
}

export type CompanyLoginDecision =
  | { action: 'reset'; userId: string; keptOldEmail?: boolean }
  | { action: 'change_email'; userId: string; email: string }
  | { action: 'adopt'; userId: string }
  | { action: 'create'; email: string }
  | { action: 'missing_email' }
  | { action: 'blocked_protected' };

/**
 * Decide which login receives the new credentials. The e-mail registered on the
 * company wins over the e-mail of a login created earlier, so editing the company
 * e-mail is reflected the next time access is generated.
 */
export function decideCompanyLogin(input: {
  companyEmail: string | null;
  logins: CompanyLogin[];
  /** Account that already owns the company e-mail, when it is none of `logins`. */
  existing: { id: string; protectedRole: boolean } | null;
}): CompanyLoginDecision {
  const { companyEmail, logins, existing } = input;
  const current = logins[0];
  if (!companyEmail) return current ? { action: 'reset', userId: current.id } : { action: 'missing_email' };

  const match = logins.find(login => login.email.trim().toLowerCase() === companyEmail);
  if (match) return { action: 'reset', userId: match.id };

  if (existing?.protectedRole) {
    return current ? { action: 'reset', userId: current.id, keptOldEmail: true } : { action: 'blocked_protected' };
  }
  if (existing) return { action: 'adopt', userId: existing.id };
  if (logins.length === 1 && !current.shared) return { action: 'change_email', userId: current.id, email: companyEmail };
  return { action: 'create', email: companyEmail };
}
