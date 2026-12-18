import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { GlassCard } from '../ui/GlassCard';
import { adminCreateGym, adminListGyms, adminOwnerInvite, adminUpdateGym, adminUpdateGymPlan, type AdminGym } from './api';
import { hexToRgb, paletteOf } from './gym';
import { GymMark } from './GymMark';
import { InviteCode } from './InviteCode';
import { OwnerBrand } from './OwnerBrand';
import { PLANS, planLabel } from './panel';
import './invites.css';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Aba "Academias" do dono do app. Ele cria a academia, entrega o convite de dono e pode
 * corrigir nome, cores e logo de qualquer uma. O dia a dia da academia é do dono dela.
 */
export function AdminGyms() {
  const [gyms, setGyms] = useState<AdminGym[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [plan, setPlan] = useState<string>('pro');
  const [editing, setEditing] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; code?: string } | null>(null);
  const load = useCallback(async () => {
    const r = await adminListGyms();
    if (r.ok) { setGyms(r.data); setLoadError(null); } else setLoadError(r.error);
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
      {loadError && (
        <div className="admin__error" role="alert">
          <span>{loadError}</span>
          <Button variant="ghost" onClick={() => void load()}>Tentar de novo</Button>
        </div>
      )}
      {!gyms && !loadError && <p className="form-note">Carregando academias…</p>}
      <ul className="admin-gyms" aria-label="Academias">
        {gyms?.map((g) => {
          const pal = paletteOf(g);
          const tint = { '--lime': pal.main, '--lime-rgb': hexToRgb(pal.main) } as CSSProperties;
          const fill = Math.min(100, Math.round((Number(g.members) / Math.max(1, g.seat_limit)) * 100));
          return (
            <li key={g.id}>
              <GlassCard className="admin-gym" style={tint}>
                <div className="admin-gym__head">
                  <GymMark gym={{ name: g.name, logo_url: g.logo_url ?? null }} size={48} />
                  <div className="admin-gym__title">
                    <strong>{g.name}</strong>
                    <span className="form-note">{g.members} de {g.seat_limit} alunos · {planLabel(g.plan)}</span>
                  </div>
                  <button type="button" className="pill-link" aria-expanded={editing === g.id}
                    onClick={() => setEditing(editing === g.id ? null : g.id)}>{editing === g.id ? 'Fechar' : 'Editar marca'}</button>
                </div>
                <div className="admin-gym__seats" role="meter" aria-label="Vagas usadas" aria-valuemin={0} aria-valuemax={100} aria-valuenow={fill}>
                  <span style={{ width: `${fill}%` }} />
                </div>
                {g.students !== undefined && g.coaches !== undefined && (
                  <span className="form-note">{plural(Number(g.coaches), 'professor', 'professores')} · {plural(Number(g.students), 'aluno', 'alunos')}</span>
                )}
                {g.checkins_30d !== undefined && Number(g.checkins_30d) > 0 && (
                  <span className="form-note">Últimos 30 dias: {g.checkins_30d} check-ins de {plural(Number(g.active_30d ?? 0), 'pessoa', 'pessoas')}</span>
                )}
                {g.owner_name
                  ? <span className="form-note">Dono: {g.owner_name}</span>
                  : <span className="form-note">Ninguém entrou como dono ainda.</span>}
                <span className="form-note">Código da recepção: {g.join_code}</span>
                {g.owner_invite && <span className="invites__line"><span className="form-note">Convite do dono</span><InviteCode code={g.owner_invite} label="Convite do dono" /></span>}

                {editing === g.id && (
                  <div className="admin-gym__edit">
                    <OwnerBrand gym={g} idPrefix={`gym-${g.id}`} savedText={`${g.name}: marca salva. Os membros veem na próxima vez que abrirem o app.`}
                      save={async (n, p, logo) => {
                        const r = await adminUpdateGym(g.id, n, p, logo);
                        if (r.ok) await load();
                        return r;
                      }} />
                  </div>
                )}

                <div className="admin-gym__actions">
                  <label className="field admin-gym__plan" htmlFor={`plan-${g.id}`}>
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
                  <Button variant="ghost" onClick={async () => {
                    const r = await adminOwnerInvite(g.id);
                    setMsg(r.ok ? { ok: true, text: `Novo convite de dono da ${g.name} (o anterior sem uso deixou de valer):`, code: r.data } : { ok: false, text: r.error });
                    await load();
                  }}>Novo convite de dono</Button>
                </div>
              </GlassCard>
            </li>
          );
        })}
        {gyms?.length === 0 && <li className="form-note">Nenhuma academia ainda.</li>}
      </ul>
    </div>
  );
}
