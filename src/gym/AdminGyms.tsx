import { useCallback, useEffect, useState } from 'react';
import { listUsers, type AdminUser } from '../admin/admin';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { GlassCard } from '../ui/GlassCard';
import { adminCreateGym, adminListGyms, adminUpdateGymPlan, type AdminGym } from './api';
import { PLANS, planLabel } from './panel';

/** Aba "Academias" do administrador da plataforma: criar academia, escolher o dono e mudar o plano. */
export function AdminGyms() {
  const [gyms, setGyms] = useState<AdminGym[] | null>(null);
  const [users, setUsers] = useState<Pick<AdminUser, 'id' | 'email'>[]>([]);
  const [name, setName] = useState('');
  const [plan, setPlan] = useState<string>('pro');
  const [owner, setOwner] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const load = useCallback(async () => {
    const r = await adminListGyms();
    if (r.ok) setGyms(r.data); else setMsg({ ok: false, text: r.error });
  }, []);
  useEffect(() => {
    void load();
    void listUsers().then((r) => { if (r.ok) setUsers(r.data); });
  }, [load]);
  const seats = PLANS.find((p) => p.key === plan)?.seats ?? 300;

  return (
    <div className="stack">
      <form className="stack" onSubmit={async (e) => {
        e.preventDefault();
        if (name.trim().length < 2 || !owner) return;
        const r = await adminCreateGym(name.trim(), plan, seats, owner);
        setMsg(r.ok ? { ok: true, text: `Academia criada. Código para os alunos: ${r.data}` } : { ok: false, text: r.error });
        if (r.ok) { setName(''); await load(); }
      }}>
        <GlassCard className="stack" style={{ padding: 16 }}>
          <strong>Nova academia</strong>
          <Field id="gym-new-name" label="Nome da academia" value={name} onChange={(e) => setName(e.target.value)} />
          <label className="field">
            <span className="field__label">Plano</span>
            <select id="gym-new-plan" className="field__input" value={plan} onChange={(e) => setPlan(e.target.value)}>
              {PLANS.map((p) => <option key={p.key} value={p.key}>{p.label} (até {p.seats} alunos)</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field__label">Dono (conta já cadastrada)</span>
            <select className="field__input" value={owner} onChange={(e) => setOwner(e.target.value)}>
              <option value="">Escolha a conta do dono</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.email}</option>)}
            </select>
          </label>
          <p className="form-note">O dono precisa ter conta (crie um convite comum, ele se cadastra, depois escolha aqui). Se ele já estiver em outra academia, sai dela.</p>
          <Button type="submit" disabled={name.trim().length < 2 || !owner}>Criar academia</Button>
        </GlassCard>
      </form>
      {msg && <p className={msg.ok ? 'form-success' : 'form-error'} role="status">{msg.text}</p>}
      <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0 }} aria-label="Academias">
        {gyms?.map((g) => (
          <li key={g.id}>
            <GlassCard style={{ padding: 14, display: 'grid', gap: 6 }}>
              <strong>{g.name}</strong>
              <span className="form-note">{g.members} de {g.seat_limit} alunos · {planLabel(g.plan)} · código {g.join_code}</span>
              <label className="field" style={{ marginBottom: 0 }}>
                <span className="field__label">Mudar plano</span>
                <select className="field__input" value={g.plan} onChange={async (e) => {
                  const p = PLANS.find((x) => x.key === e.target.value)!;
                  const r = await adminUpdateGymPlan(g.id, p.key, p.seats);
                  setMsg(r.ok ? { ok: true, text: `${g.name} agora no plano ${p.label}.` } : { ok: false, text: r.error });
                  await load();
                }}>
                  {PLANS.map((p) => <option key={p.key} value={p.key}>{p.label} (até {p.seats})</option>)}
                </select>
              </label>
            </GlassCard>
          </li>
        ))}
        {gyms?.length === 0 && <li className="form-note">Nenhuma academia ainda.</li>}
      </ul>
    </div>
  );
}
