import { describe, expect, test } from 'bun:test';
import { planPsychosocialImport } from '../../../src/lib/pgr/psychosocialImport';

const dims = ['Demandas', 'Controle'];

describe('importação psicossocial para o inventário do PGR', () => {
  test('todo fator importado sai vinculado a um GHE escolhido', () => {
    const plan = planPsychosocialImport({ dimensions: dims, gheIds: ['g1', 'g2'], existing: [] });
    expect(plan.inserts).toHaveLength(4);
    expect(plan.inserts.every(i => i.ghe_id === 'g1' || i.ghe_id === 'g2')).toBe(true);
    expect(plan.inserts.filter(i => i.ghe_id === 'g2').map(i => i.agent_name)).toEqual([
      'Fator psicossocial — Demandas',
      'Fator psicossocial — Controle',
    ]);
  });

  test('sem GHE escolhido nada é criado', () => {
    const plan = planPsychosocialImport({ dimensions: dims, gheIds: [], existing: [] });
    expect(plan.inserts).toHaveLength(0);
    expect(plan.updates).toHaveLength(0);
  });

  test('fatores já importados sem GHE são vinculados em vez de duplicados', () => {
    const plan = planPsychosocialImport({
      dimensions: dims,
      gheIds: ['g1', 'g2'],
      existing: [
        { id: 'r1', ghe_id: null, agent_name: 'Fator psicossocial — Demandas' },
        { id: 'r2', ghe_id: null, agent_name: 'Fator psicossocial — Controle' },
      ],
    });
    expect(plan.updates).toEqual([{ id: 'r1', ghe_id: 'g1' }, { id: 'r2', ghe_id: 'g1' }]);
    expect(plan.inserts.map(i => i.ghe_id)).toEqual(['g2', 'g2']);
  });

  test('não repete o fator em um GHE que já o possui', () => {
    const plan = planPsychosocialImport({
      dimensions: dims,
      gheIds: ['g1'],
      existing: [{ id: 'r1', ghe_id: 'g1', agent_name: 'Fator psicossocial — Demandas' }],
    });
    expect(plan.skipped).toBe(1);
    expect(plan.inserts).toEqual([{ ghe_id: 'g1', agent_name: 'Fator psicossocial — Controle' }]);
  });
});
