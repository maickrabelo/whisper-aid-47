export function isActiveAssignment(
  assignment: { valid_from: string | null; valid_to: string | null },
  now: number,
): boolean {
  const from = assignment.valid_from ? Date.parse(assignment.valid_from) : -Infinity;
  const to = assignment.valid_to ? Date.parse(assignment.valid_to) : Infinity;
  return from <= now && now <= to;
}