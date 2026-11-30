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