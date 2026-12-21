import { describe, expect, test } from 'bun:test';
import { findAccountByEmail, hasProtectedRole } from '../../../supabase/functions/sst-reset-company-password/accountLookup';

describe('company access account lookup', () => {
  test('finds the Aupa account beyond the default first 50 users', async () => {
    const accounts = Array.from({ length: 844 }, (_, i) => ({ id: String(i), email: `user${i}@example.test` }));
    accounts[843] = { id: 'aupa', email: 'reverson@amendex.com.br' };
    const found = await findAccountByEmail(async ({ page, perPage }) => ({
      data: { users: accounts.slice((page - 1) * perPage, page * perPage) }, error: null,
    }), ' ReVeRsOn@amendex.com.br ');
    expect(found?.id).toBe('aupa');
  });

  test('searches later pages instead of incorrectly creating a duplicate', async () => {
    const pages: number[] = [];
    const found = await findAccountByEmail(async ({ page }) => {
      pages.push(page);
      return { data: { users: page === 1
        ? Array.from({ length: 1000 }, (_, i) => ({ id: String(i), email: `user${i}@example.test` }))
        : [{ id: 'existing', email: 'existing@example.test' }] }, error: null };
    }, 'existing@example.test');
    expect(found?.id).toBe('existing');
    expect(pages).toEqual([1, 2]);
  });

  test('an absent account is returned only after exhausting pages', async () => {
    expect(await findAccountByEmail(async () => ({ data: { users: [] }, error: null }), 'new@example.test')).toBeNull();
  });

  test('a lookup failure cannot be treated as an absent account', async () => {
    await expect(findAccountByEmail(async () => ({ data: null, error: { message: 'Auth unavailable' } }), 'existing@example.test')).rejects.toThrow('Auth unavailable');
  });

  test('the mixed company/SST account used by Aupa cannot have its password reset as a company', () => {
    expect(hasProtectedRole(['company', 'sst'])).toBe(true);
    expect(hasProtectedRole(['company'])).toBe(false);
  });

  test('admin and sales accounts remain protected', () => {
    expect(hasProtectedRole(['admin'])).toBe(true);
    expect(hasProtectedRole(['sales'])).toBe(true);
  });
});
import { decideCompanyLogin } from '../../../supabase/functions/sst-reset-company-password/accountLookup';

describe('company login follows the e-mail registered on the company', () => {
  const old = { id: 'old', email: 'antigo@empresa.test', shared: false };

  test('an edited company e-mail replaces the e-mail of its own login', () => {
    expect(decideCompanyLogin({ companyEmail: 'novo@empresa.test', logins: [old], existing: null }))
      .toEqual({ action: 'change_email', userId: 'old', email: 'novo@empresa.test' });
  });

  test('an unchanged e-mail only resets the password', () => {
    expect(decideCompanyLogin({ companyEmail: 'antigo@empresa.test', logins: [{ ...old, email: 'Antigo@Empresa.test' }], existing: null }))
      .toEqual({ action: 'reset', userId: 'old' });
  });

  test('a login shared with other companies keeps its e-mail and a new login is created', () => {
    expect(decideCompanyLogin({ companyEmail: 'novo@empresa.test', logins: [{ ...old, shared: true }], existing: null }))
      .toEqual({ action: 'create', email: 'novo@empresa.test' });
  });

  test('with several people in the company nobody has the e-mail rewritten', () => {
    const decision = decideCompanyLogin({ companyEmail: 'novo@empresa.test', logins: [old, { id: 'colab', email: 'c@empresa.test', shared: false }], existing: null });
    expect(decision).toEqual({ action: 'create', email: 'novo@empresa.test' });
  });

  test('a new e-mail that already has an account uses that account', () => {
    expect(decideCompanyLogin({ companyEmail: 'novo@empresa.test', logins: [old], existing: { id: 'other', protectedRole: false } }))
      .toEqual({ action: 'adopt', userId: 'other' });
  });

  test('a manager e-mail is never taken over: the previous login is kept', () => {
    expect(decideCompanyLogin({ companyEmail: 'gestora@sst.test', logins: [old], existing: { id: 'sst', protectedRole: true } }))
      .toEqual({ action: 'reset', userId: 'old', keptOldEmail: true });
    expect(decideCompanyLogin({ companyEmail: 'gestora@sst.test', logins: [], existing: { id: 'sst', protectedRole: true } }))
      .toEqual({ action: 'blocked_protected' });
  });

  test('a company without e-mail and without login cannot get access', () => {
    expect(decideCompanyLogin({ companyEmail: null, logins: [], existing: null })).toEqual({ action: 'missing_email' });
  });
});
