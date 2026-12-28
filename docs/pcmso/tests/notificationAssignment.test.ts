import { describe, expect, test } from 'bun:test';
import { isActiveAssignment } from '../../../supabase/functions/notify-pcmso-review/assignment';

describe('PCMSO notification physician validity', () => {
  const now = Date.parse('2026-12-28T15:29:00Z');
  test('includes a physician registered earlier on the same day', () => {
    expect(isActiveAssignment({ valid_from: '2026-12-28T14:00:00+00:00', valid_to: null }, now)).toBe(true);
  });
  test('does not include a future assignment on the same day', () => {
    expect(isActiveAssignment({ valid_from: '2026-12-28T16:00:00Z', valid_to: null }, now)).toBe(false);
  });
  test('does not include an assignment expired earlier on the same day', () => {
    expect(isActiveAssignment({ valid_from: '2026-12-27T14:00:00Z', valid_to: '2026-12-28T14:00:00Z' }, now)).toBe(false);
  });
});