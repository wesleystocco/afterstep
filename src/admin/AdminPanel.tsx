import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { db, getMeta } from '../db/local';
import type { Exercise } from '../db/types';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { GlassCard } from '../ui/GlassCard';
import { Screen } from '../ui/Screen';
import { TabPanel, Tabs } from '../ui/Tabs';
import { Icon } from '../ui/icons';
import {
  adminSummary, createInvite, deleteUser, listInvites, listUsers, removeExercise, revokeInvite, saveExercise, setDisabled,
  type AdminInvite, type AdminSummary, type AdminUser, type ExerciseInput,
} from './admin';
import { AdminGyms } from '../gym/AdminGyms';
import { adminListGyms } from '../gym/api';
import './admin.css';

type Tab = 'users' | 'invites' | 'gyms' | 'exercises';
const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');

export function confirmMatches(typed: string, email: string): boolean {
  return typed.trim().toLowerCase() === email.toLowerCase();
}

const SQL_FOR: Record<string, string[]> = {
  foods: ['0005_nutrition.sql', '0006_foods_taco.sql'],
  meal_entries: ['0005_nutrition.sql', '0006_foods_taco.sql'],
  profiles: ['0005_nutrition.sql', '0007_plan_profile.sql', '0008_goal_preferences.sql'],
  water_logs: ['0002_water.sql'],
  check_ins: ['0003_checkin.sql'],
  body_measurements: ['0004_body_measurements.sql'],
};

/** Arquivos de supabase/migrations que faltam rodar, pelas partes que o servidor recusou. */
export function missingUpdates(waiting: string[]): string[] {
  return [...new Set(waiting.flatMap((w) => SQL_FOR[w] ?? []))].sort();
}

export function AdminPanel() {
  const [tab, setTab] = useState<Tab>('users');
  const [missing, setMissing] = useState<string[]>([]);
  useEffect(() => { void getMeta<string[]>('sync_waiting').then((w) => setMissing(missingUpdates(w ?? []))); }, []);
  return (
    <Screen className="admin">
      <header className="admin__head">
        <Link to="/perfil" className="icon-btn" aria-label="Voltar para Perfil"><Icon name="chevron-left" size={20} /></Link>
        <h1 className="screen__title">Administrador</h1>
      </header>
      <p className="form-note admin__note"><Icon name="shield" size={16} /> Você vê contas, convites e academias. Treinos, medidas e dados de saúde das pessoas nunca aparecem aqui.</p>
      {missing.length > 0 && (
        <p className="admin__warn" role="status"><Icon name="alert" size={16} /> O banco ainda não tem tudo o que o app usa (falta: {missing.join(', ')}). Cole o arquivo supabase/TUDO.sql no SQL Editor do Supabase e rode. Até lá, esses dados ficam guardados nos aparelhos.</p>
      )}
      <Summary />
      <Tabs id="admin" label="Seções" value={tab} onChange={setTab}
        items={[['users', 'Usuários'], ['invites', 'Convites'], ['gyms', 'Academias'], ['exercises', 'Exercícios']] as const} />
      <TabPanel id="admin" value={tab} className="admin__panel">
        {tab === 'users' && <UsersTab />}
        {tab === 'invites' && <InvitesTab />}
        {tab === 'gyms' && <AdminGyms />}
        {tab === 'exercises' && <ExercisesTab />}
      </TabPanel>
    </Screen>
  );
}

/** Números do topo: contas, quem usou na semana, treinos registrados e academias. Sem dado de saúde. */
function Summary() {
  const [sum, setSum] = useState<AdminSummary | null>(null);
  useEffect(() => {
    void Promise.all([listUsers(), adminListGyms()]).then(([users, gyms]) => {
      if (users.ok) setSum(adminSummary(users.data, gyms.ok ? gyms.data : []));
    });
  }, []);
  if (!sum) return null;
  const tiles: [string, number, string?][] = [
    ['Contas', sum.accounts, sum.newThisWeek ? `+${sum.newThisWeek} nesta semana` : undefined],
    ['Ativas em 7 dias', sum.activeThisWeek, sum.disabled ? `${sum.disabled} desativada${sum.disabled > 1 ? 's' : ''}` : undefined],
    ['Treinos registrados', sum.workouts],
    ['Academias', sum.gyms, `${sum.gymMembers} pessoas`],
  ];
  return (
    <section className="admin__summary" aria-label="Resumo">
      {tiles.map(([label, n, note]) => (
        <GlassCard key={label} className="admin__stat">
          <span className="admin__stat-label">{label}</span>
          <strong>{n.toLocaleString('pt-BR')}</strong>
          {note && <span className="form-note">{note}</span>}
        </GlassCard>
      ))}
    </section>
  );
}

function UsersTab() {
  const { userId } = useAuth();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<AdminUser | null>(null);
  const [typed, setTyped] = useState('');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    const res = await listUsers();
    if (res.ok) { setUsers(res.data); setError(null); } else setError(res.error);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function act(run: () => Promise<{ ok: boolean; error?: string }>) {
    const res = await run();
    if (!res.ok) setError(res.error ?? 'Falha');
    await load();
  }

  if (error && !users) {
    return (
      <div className="admin__error" role="alert">
        <span>{error}</span>
        <Button variant="ghost" onClick={() => void load()}>Tentar de novo</Button>
      </div>
    );
  }
  if (!users) return <p className="form-note">Carregando…</p>;
  const q = query.trim().toLowerCase();
  const shown = q ? users.filter((u) => u.email.toLowerCase().includes(q)) : users;

  return (
    <div className="stack">
      {error && <p className="form-error" role="alert">{error}</p>}
      <Field id="admin-search" label="Buscar conta por e-mail" type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
      <p className="form-note">{q ? `${shown.length} de ${users.length} contas` : `${users.length} contas`}. Treinos e medidas das pessoas não são exibidos aqui.</p>
      {shown.map((u) => (
        <GlassCard key={u.id} className="admin__user">
          <strong>{u.email}{u.role === 'admin' ? ' · admin' : ''}{u.disabled ? ' · desativada' : ''}</strong>
          <span className="form-note">Criada {fmt(u.created_at)} · último acesso {fmt(u.last_sign_in_at)}</span>
          <span className="form-note">Última sincronização {fmt(u.last_sync_at)} · {u.sessions_count} treinos · convite {u.invite_code ?? '—'}</span>
          {u.id !== userId && (
            <div className="home__row">
              <Button variant="ghost" onClick={() => act(() => setDisabled(u.id, !u.disabled))}>{u.disabled ? 'Reativar' : 'Desativar'}</Button>
              <Button variant="danger" onClick={() => { setDeleting(u); setTyped(''); }}>Excluir</Button>
            </div>
          )}
        </GlassCard>
      ))}
      {deleting && (
        <div className="picker" role="dialog" aria-modal="true" aria-label="Excluir conta">
          <h2>Excluir {deleting.email}?</h2>
          <p className="form-error">Isso apaga a conta e todos os dados e não pode ser desfeito.</p>
          <Field id="confirm-email" label="Digite o e-mail da conta para confirmar" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          <div className="stack">
            <Button variant="danger" disabled={!confirmMatches(typed, deleting.email)}
              onClick={async () => { const u = deleting; setDeleting(null); await act(() => deleteUser(u.id)); }}>Excluir para sempre</Button>
            <Button variant="ghost" onClick={() => setDeleting(null)}>Cancelar</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function InvitesTab() {
  const [invites, setInvites] = useState<AdminInvite[] | null>(null);
  const [uses, setUses] = useState('10');
  const [message, setMessage] = useState<string | null>(null);
  const load = useCallback(async () => {
    const res = await listInvites();
    if (res.ok) setInvites(res.data); else setMessage(res.error);
  }, []);
  useEffect(() => { void load(); }, [load]);

  return (
    <div className="stack">
      <GlassCard>
        <Field id="uses" label="Quantas pessoas podem usar o convite" inputMode="numeric" value={uses} onChange={(e) => setUses(e.target.value)} />
        <Button onClick={async () => {
          const res = await createInvite(Number(uses));
          setMessage(res.ok ? `Novo convite: ${res.data}` : res.error);
          if (res.ok) await load();
        }}>Criar convite</Button>
        {message && <p role="status" className="form-note">{message}</p>}
      </GlassCard>
      {invites?.map((i) => (
        <GlassCard key={i.code} className="row-card">
          <div><strong>{i.code}</strong><div className="form-note">{i.uses} de {i.max_uses} usos{i.revoked ? ' · revogado' : ''}</div></div>
          {!i.revoked && <Button variant="ghost" onClick={async () => { await revokeInvite(i.code); await load(); }}>Revogar</Button>}
        </GlassCard>
      ))}
    </div>
  );
}

function ExercisesTab() {
  const [list, setList] = useState<Exercise[]>([]);
  const [draft, setDraft] = useState<ExerciseInput | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const load = useCallback(async () => setList((await db.exercises.toArray()).filter((e) => e.deleted_at === null).sort((a, b) => a.name.localeCompare(b.name))), []);
  useEffect(() => { void load(); }, [load]);

  return (
    <div className="stack">
      <p className="form-note">Alterações chegam aos aparelhos na próxima sincronização.</p>
      <Button variant="ghost" onClick={() => setDraft({ slug: '', name: '', muscle_group: '', equipment: null })}>+ Adicionar exercício</Button>
      {message && <p role="status" className="form-note">{message}</p>}
      {draft && (
        <GlassCard>
          <Field id="ex-name" label="Nome" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <Field id="ex-slug" label="Código (sem espaços)" value={draft.slug} onChange={(e) => setDraft({ ...draft, slug: e.target.value })} />
          <Field id="ex-group" label="Grupo muscular" value={draft.muscle_group} onChange={(e) => setDraft({ ...draft, muscle_group: e.target.value })} />
          <Field id="ex-eq" label="Equipamento" value={draft.equipment ?? ''} onChange={(e) => setDraft({ ...draft, equipment: e.target.value || null })} />
          <Button onClick={async () => {
            const res = await saveExercise(draft);
            setMessage(res.ok ? 'Salvo no servidor' : res.error);
            if (res.ok) { setDraft(null); }
          }}>Salvar</Button>
          <Button variant="ghost" onClick={() => setDraft(null)}>Cancelar</Button>
        </GlassCard>
      )}
      {list.map((e) => (
        <GlassCard key={e.id} className="row-card">
          <div><strong>{e.name}</strong><div className="form-note">{e.muscle_group} · {e.equipment ?? 'sem equipamento'}</div></div>
          <div>
            <button className="text-btn" onClick={() => setDraft({ id: e.id, slug: e.slug, name: e.name, muscle_group: e.muscle_group, equipment: e.equipment })}>Editar</button>
            <button className="text-btn text-btn--danger" onClick={async () => { const res = await removeExercise(e.id); setMessage(res.ok ? 'Removido no servidor' : res.error); }}>Remover</button>
          </div>
        </GlassCard>
      ))}
    </div>
  );
}
