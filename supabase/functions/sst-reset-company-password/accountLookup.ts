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