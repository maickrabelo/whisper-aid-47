import { useState } from 'react';
import { Loader2, Plus, Trash2, Users } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { validCpf } from '@/lib/esocial/common';
import type { S2240Group } from '@/lib/esocial/s2240';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

const emptyForm = { full_name: '', cpf: '', registration_number: '', admission_date: '' };

export function S2240WorkersEditor({ groups, onChange }: { groups: S2240Group[]; onChange: (groups: S2240Group[]) => void }) {
  const [selected, setSelected] = useState<S2240Group | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const group = selected ? groups.find(g => g.id === selected.id) ?? null : null;

  const addWorker = async () => {
    if (!group) return;
    const cpf = form.cpf.replace(/\D/g, '');
    if (!form.full_name.trim() || !validCpf(cpf) || !form.registration_number.trim() || !form.admission_date) {
      toast.error('Preencha nome, CPF válido, matrícula e data de admissão.');
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.from('pgr_ghe_workers').insert({
      ghe_id: group.id,
      full_name: form.full_name.trim(),
      cpf,
      registration_number: form.registration_number.trim(),
      admission_date: form.admission_date,
    }).select('id,full_name,cpf,registration_number,admission_date').single();
    setBusy(false);
    if (error) {
      toast.error(error.code === '23505' ? 'Este trabalhador já está vinculado ao GHE.' : 'Não foi possível salvar o trabalhador.');
      return;
    }
    onChange(groups.map(g => g.id === group.id ? { ...g, pgr_ghe_workers: [...g.pgr_ghe_workers, data] } : g));
    setForm(emptyForm);
    toast.success('Trabalhador vinculado ao GHE.');
  };

  const removeWorker = async (workerId: string) => {
    if (!group) return;
    setBusy(true);
    const { error } = await supabase.from('pgr_ghe_workers').delete().eq('id', workerId).eq('ghe_id', group.id);
    setBusy(false);
    if (error) { toast.error('Não foi possível remover o vínculo.'); return; }
    onChange(groups.map(g => g.id === group.id ? { ...g, pgr_ghe_workers: g.pgr_ghe_workers.filter(w => w.id !== workerId) } : g));
    toast.success('Vínculo removido.');
  };

  return <>
    <div className="space-y-2 rounded-md border p-3">
      <div className="flex items-start gap-2">
        <Users className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="text-sm text-muted-foreground">O S-2240 exige os dados individuais dos trabalhadores. A quantidade informada no GHE, sozinha, não gera os eventos.</p>
      </div>
      <div className="space-y-2">
        {groups.map(g => <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 px-3 py-2 text-sm">
          <span className="min-w-0 break-words font-medium">{g.name}</span>
          <Button type="button" size="sm" variant={g.pgr_ghe_workers.length ? 'outline' : 'default'} onClick={() => { setSelected(g); setForm(emptyForm); }}>
            {g.pgr_ghe_workers.length ? `${g.pgr_ghe_workers.length} trabalhador(es)` : 'Cadastrar trabalhadores'}
          </Button>
        </div>)}
      </div>
    </div>

    <Dialog open={!!group} onOpenChange={open => !open && setSelected(null)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Trabalhadores — {group?.name}</DialogTitle>
          <DialogDescription>Cadastre cada pessoa exposta neste GHE. CPF, matrícula e admissão devem ser os mesmos do eSocial.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1 sm:col-span-2"><Label htmlFor="s2240-worker-name">Nome completo</Label><Input id="s2240-worker-name" value={form.full_name} onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))} maxLength={200} /></div>
          <div className="space-y-1"><Label htmlFor="s2240-worker-cpf">CPF</Label><Input id="s2240-worker-cpf" value={form.cpf} onChange={e => setForm(f => ({ ...f, cpf: e.target.value }))} maxLength={14} inputMode="numeric" /></div>
          <div className="space-y-1"><Label htmlFor="s2240-worker-registration">Matrícula no eSocial</Label><Input id="s2240-worker-registration" value={form.registration_number} onChange={e => setForm(f => ({ ...f, registration_number: e.target.value }))} maxLength={30} /></div>
          <div className="space-y-1"><Label htmlFor="s2240-worker-admission">Data de admissão</Label><Input id="s2240-worker-admission" type="date" value={form.admission_date} onChange={e => setForm(f => ({ ...f, admission_date: e.target.value }))} /></div>
          <div className="flex items-end"><Button type="button" className="w-full gap-2" disabled={busy} onClick={() => void addWorker()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Adicionar trabalhador</Button></div>
        </div>
        <div className="divide-y rounded-md border">
          {group?.pgr_ghe_workers.length ? group.pgr_ghe_workers.map(w => <div key={w.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <div className="min-w-0"><p className="break-words font-medium">{w.full_name}</p><p className="text-xs text-muted-foreground">Matrícula {w.registration_number} · Admissão {w.admission_date ? new Date(`${w.admission_date}T12:00:00`).toLocaleDateString('pt-BR') : 'não informada'}</p></div>
            <Button type="button" size="icon" variant="ghost" disabled={busy} aria-label={`Remover ${w.full_name}`} onClick={() => void removeWorker(w.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </div>) : <p className="p-4 text-center text-sm text-muted-foreground">Nenhum trabalhador vinculado a este GHE.</p>}
        </div>
        <DialogFooter><Button type="button" variant="outline" onClick={() => setSelected(null)}>Concluir</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
