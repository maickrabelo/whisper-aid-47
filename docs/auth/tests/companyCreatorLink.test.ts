import { describe, expect, test } from 'bun:test';
import { ensureCreatorCompanyAccess } from '../../../supabase/functions/_shared/link-company-creator';

const managerId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const companyId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

type FakeRow = { id: string } | null;

function fakeClient(opts: { existing?: FakeRow; selectError?: string; insertError?: string }) {
  const calls: Array<Record<string, unknown>> = [];
  let insertUsed = false;

  const client = {
    from(table: string) {
      calls.push({ table });
      return {
        select() {
          return {
            eq() {
              return {
                eq() {
                  return {
                    maybeSingle: async () => ({
                      data: opts.selectError ? null : (opts.existing ?? null),
                      error: opts.selectError ? { message: opts.selectError } : null,
                    }),
                  };
                },
              };
            },
          };
        },
        insert(values: Record<string, unknown>) {
          insertUsed = true;
          calls.push({ table: 'insert', values });
          return Promise.resolve({ error: opts.insertError ? { message: opts.insertError } : null });
        },
      };
    },
  };

  return { client, calls, wasInsertUsed: () => insertUsed };
}

describe('company creator auto-link', () => {
  test('links the manager who just registered the company', async () => {
    const { client, wasInsertUsed } = fakeClient({ existing: null });
    const result = await ensureCreatorCompanyAccess(client, managerId, companyId);
    expect(result).toEqual({ linked: true });
    expect(wasInsertUsed()).toBe(true);
  });

  test('does not duplicate an existing link', async () => {
    const { client, wasInsertUsed } = fakeClient({ existing: { id: 'link-1' } });
    const result = await ensureCreatorCompanyAccess(client, managerId, companyId);
    expect(result).toEqual({ linked: false });
    expect(wasInsertUsed()).toBe(false);
  });

  test('a failed lookup never reaches the insert', async () => {
    const { client, wasInsertUsed } = fakeClient({ selectError: 'Database unavailable' });
    const result = await ensureCreatorCompanyAccess(client, managerId, companyId);
    expect(result.linked).toBe(false);
    expect(result.error).toBe('Database unavailable');
    expect(wasInsertUsed()).toBe(false);
  });

  test('a failed insert is reported instead of being swallowed', async () => {
    const { client } = fakeClient({ existing: null, insertError: 'permission denied for user_companies' });
    const result = await ensureCreatorCompanyAccess(client, managerId, companyId);
    expect(result.linked).toBe(false);
    expect(result.error).toContain('user_companies');
  });

  test('a missing company or user cannot create a link', async () => {
    const { client, wasInsertUsed } = fakeClient({ existing: null });
    expect(await ensureCreatorCompanyAccess(client, null, companyId)).toEqual({
      linked: false,
      error: 'Usuário ou empresa não informados.',
    });
    expect(await ensureCreatorCompanyAccess(client, managerId, '')).toEqual({
      linked: false,
      error: 'Usuário ou empresa não informados.',
    });
    expect(wasInsertUsed()).toBe(false);
  });
});
