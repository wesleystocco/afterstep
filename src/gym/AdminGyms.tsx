import { useCallback, useEffect, useState } from 'react';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { GlassCard } from '../ui/GlassCard';
import { adminCreateGym, adminListGyms, adminOwnerInvite, adminUpdateGymPlan, type AdminGym } from './api';
import { InviteCode } from './InviteCode';
import { PLANS, planLabel } from './panel';
import './invites.css';

/**
 * Aba "Academias" do dono do app. Ele cria a academia e entrega o convite de dono;
 * quem administra a academia é o dono dela, não o dono do app.
 */
export function AdminGyms() {
  const [gyms, setGyms] = useState<AdminGym[] | null>(null);
  const [name, setName] = useState('');
  const [plan, setPlan] = useState<string>('pro');
  const [msg, setMsg] = useState<{ ok: boolean; text: string; code?: string } | null>(null);
  const load = useCallback(async () => {
    const r = await adminListGyms();
    if (r.ok) setGyms(r.data); else setMsg({ ok: false, text: r.error });
  }, []);
  useEffect(() => { void load(); }, [load]);
  const seats = PLANS.find((p) => p.key === plan)?.seats ?? 300;

  return (
    <div className="stack">
      <form className="stack" onSubmit={async (e) => {
        e.preventDefault();
        const n = name.trim();
        if (n.length < 2) return;
        const r = await adminCreateGym(n, plan, seats);
        setMsg(r.ok ? { ok: true, text: `${n} criada. Mande este convite para o dono da academia:`, code: r.data } : { ok: false, text: r.error });
        if (r.ok) { setName(''); await load(); }
      }}>
        <GlassCard className="stack" style={{ padding: 16 }}>
          <strong>Nova academia</strong>
          <Field id="gym-new-name" label="Nome da academia" value={name} onChange={(e) => setName(e.target.value)} />
          <label className="field" htmlFor="gym-new-plan">
            <span className="field__label">Plano</span>
            <select id="gym-new-plan" className="field__input" value={plan} onChange={(e) => setPlan(e.target.value)}>
              {PLANS.map((p) => <option key={p.key} value={p.key}>{p.label} (até {p.seats} alunos)</option>)}
            </select>
          </label>
          <p className="form-note">Você recebe um convite de dono, de 1 uso. O dono se cadastra com ele (ou entra com ele, se já tiver conta) e cuida da academia: nome, logo, cores e convites para professores e alunos.</p>
          <Button type="submit" disabled={name.trim().length < 2}>Criar academia e convite do dono</Button>
        </GlassCard>
      </form>
      {msg && (
        <div className={msg.ok ? 'form-success invites__done' : 'form-error'} role="status">
          <span>{msg.text}</span>
          {msg.code && <InviteCode code={msg.code} label="Convite do dono" />}
        </div>
      )}
      <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0 }} aria-label="Academias">
        {gyms?.map((g) => (
          <li key={g.id}>
            <GlassCard style={{ padding: 14, display: 'grid', gap: 8 }}>
              <strong>{g.name}</strong>
              <span className="form-note">{g.members} de {g.seat_limit} alunos · {planLabel(g.plan)}</span>
              {g.owner_name
                ? <span className="form-note">Dono: {g.owner_name}</span>
                : <span className="form-note">Ninguém entrou como dono ainda.</span>}
              {g.owner_invite && <span className="invites__line"><span className="form-note">Convite do dono</span><InviteCode code={g.owner_invite} label="Convite do dono" /></span>}
              <div className="invites__actions">
                <label className="field" htmlFor={`plan-${g.id}`} style={{ marginBottom: 0, flex: 1 }}>
                  <span className="field__label">Mudar plano</span>
                  <select id={`plan-${g.id}`} className="field__input" value={g.plan} onChange={async (e) => {
                    const p = PLANS.find((x) => x.key === e.target.value)!;
                    const r = await adminUpdateGymPlan(g.id, p.key, p.seats);
                    setMsg(r.ok ? { ok: true, text: `${g.name} agora no plano ${p.label}.` } : { ok: false, text: r.error });
                    await load();
                  }}>
                    {PLANS.map((p) => <option key={p.key} value={p.key}>{p.label} (até {p.seats})</option>)}
                  </select>
                </label>
                <button type="button" className="text-btn" onClick={async () => {
                  const r = await adminOwnerInvite(g.id);
                  setMsg(r.ok ? { ok: true, text: `Novo convite de dono da ${g.name} (o anterior sem uso deixou de valer):`, code: r.data } : { ok: false, text: r.error });
                  await load();
                }}>Novo convite de dono</button>
              </div>
            </GlassCard>
          </li>
        ))}
        {gyms?.length === 0 && <li className="form-note">Nenhuma academia ainda.</li>}
      </ul>
    </div>
  );
}
