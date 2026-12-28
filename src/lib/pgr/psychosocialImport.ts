// Decide como os fatores psicossociais de uma avaliação entram no inventário do PGR.
// Cada risco do inventário pertence a um único GHE, então cada GHE escolhido recebe
// a sua própria cópia de cada fator. Itens já importados sem GHE são reaproveitados
// em vez de duplicados.

export interface ExistingPsychosocialRisk {
  id: string;
  ghe_id: string | null;
  agent_name: string;
}

export interface PsychosocialImportPlan {
  inserts: { ghe_id: string; agent_name: string }[];
  updates: { id: string; ghe_id: string }[];
  skipped: number;
}

export const psychosocialAgentName = (dimension: string) => `Fator psicossocial — ${dimension}`;

export function planPsychosocialImport(input: {
  dimensions: string[];
  gheIds: string[];
  existing: ExistingPsychosocialRisk[];
}): PsychosocialImportPlan {
  const gheIds = Array.from(new Set(input.gheIds.filter(Boolean)));
  const dimensions = Array.from(new Set(input.dimensions));
  const plan: PsychosocialImportPlan = { inserts: [], updates: [], skipped: 0 };

  const linked = new Set(
    input.existing.filter(r => r.ghe_id).map(r => `${r.ghe_id}|${r.agent_name}`),
  );
  const unlinked = new Map<string, string[]>();
  input.existing.filter(r => !r.ghe_id).forEach(r => {
    unlinked.set(r.agent_name, [...(unlinked.get(r.agent_name) ?? []), r.id]);
  });

  for (const gheId of gheIds) {
    for (const dimension of dimensions) {
      const agentName = psychosocialAgentName(dimension);
      if (linked.has(`${gheId}|${agentName}`)) {
        plan.skipped += 1;
        continue;
      }
      const reusableId = unlinked.get(agentName)?.shift();
      if (reusableId) plan.updates.push({ id: reusableId, ghe_id: gheId });
      else plan.inserts.push({ ghe_id: gheId, agent_name: agentName });
    }
  }
  return plan;
}
