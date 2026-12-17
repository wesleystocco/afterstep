import { useCallback, useEffect, useState } from 'react';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { createInvite, gymInvites, revokeInvite, type GymInvite, type InviteRole } from './api';
import { InviteCode } from './InviteCode';
import './invites.css';

const USES = [1, 10, 30, 100] as const;
const ROLE_NAME: Record<InviteRole, string> = { coach: 'Professor', student: 'Aluno' };
const day = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });

/**
 * Convites da academia. O dono convida professores e alunos; o professor só alunos.
 * Cada convite vale para um número de pessoas: assim o dono controla quantos entram.
 */
export function GymInvites({ canInviteCoach }: { canInviteCoach: boolean }) {
  const [list, setList] = useState<GymInvite[] | null>(null);
  const [role, setRole] = useState<InviteRole>('student');
  const [uses, setUses] = useState<number>(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; code?: string } | null>(null);
  const load = useCallback(async () => {
    const r = await gymInvites();
    if (r.ok) setList(r.data); else setMsg({ ok: false, text: r.error });
  }, []);
  useEffect(() => { void load(); }, [load]);
  const kind = canInviteCoach ? role : 'student';

  async function create() {
    setBusy(true);
    const r = await createInvite(kind, uses);
    setMsg(r.ok
      ? { ok: true, text: `Convite de ${ROLE_NAME[kind].toLowerCase()} para ${uses === 1 ? '1 pessoa' : `${uses} pessoas`}. Mande o código; quem tem conta entra pela tela Academia, quem não tem se cadastra com ele.`, code: r.data }
      : { ok: false, text: r.error });
    setBusy(false);
    await load();
  }

  const open = list?.filter((i) => !i.revoked && i.uses < i.max_uses) ?? [];
  const closed = list?.filter((i) => i.revoked || i.uses >= i.max_uses) ?? [];

  return (
    <div className="owner__stack">
      <GlassCard className="invites__form">
        <h2 className="owner__h2">Novo convite</h2>
        {canInviteCoach && (
          <div className="invites__uses" role="radiogroup" aria-label="Quem vai entrar">
            {(['coach', 'student'] as const).map((r) => (
              <button key={r} type="button" role="radio" aria-checked={role === r} className={`chip ${role === r ? 'chip--on' : ''}`} onClick={() => setRole(r)}>{ROLE_NAME[r]}</button>
            ))}
          </div>
        )}
        <div className="invites__uses" role="radiogroup" aria-label="Quantas pessoas podem usar">
          {USES.map((n) => (
            <button key={n} type="button" role="radio" aria-checked={uses === n} className={`chip ${uses === n ? 'chip--on' : ''}`} onClick={() => setUses(n)}>
              {n === 1 ? '1 pessoa' : `${n} pessoas`}
            </button>
          ))}
        </div>
        <p className="form-note">
          {kind === 'coach'
            ? 'Professor não ocupa vaga do plano. Ele vê os treinos só de quem escolheu compartilhar.'
            : 'Cada aluno ocupa uma vaga do plano. O código da recepção continua valendo para quem chega pelo balcão.'}
        </p>
        <Button onClick={() => void create()} disabled={busy}>Criar convite</Button>
      </GlassCard>

      {msg && (
        <div className={msg.ok ? 'form-success invites__done' : 'form-error'} role="status">
          <span>{msg.text}</span>
          {msg.code && <InviteCode code={msg.code} label="Convite" />}
        </div>
      )}

      {list && (
        <ul className="invites__list" aria-label="Convites da academia">
          {[...open, ...closed].map((i) => {
            const off = i.revoked || i.uses >= i.max_uses;
            return (
              <li key={i.code} className={`invites__item${off ? ' is-off' : ''}`}>
                <span className="invites__line">
                  <span className={`invites__role invites__role--${i.role}`}>{ROLE_NAME[i.role]}</span>
                  {off ? <strong className="invite-code__value">{i.code}</strong> : <InviteCode code={i.code} label={`Convite de ${ROLE_NAME[i.role].toLowerCase()}`} />}
                </span>
                {!off && (
                  <button type="button" className="text-btn text-btn--danger" aria-label={`Cancelar convite ${i.code}`} onClick={async () => {
                    const r = await revokeInvite(i.code);
                    if (!r.ok) setMsg({ ok: false, text: r.error });
                    await load();
                  }}>Cancelar</button>
                )}
                <span className="invites__meta">
                  <strong className="invites__count">{i.revoked ? 'Cancelado' : `${i.uses} de ${i.max_uses} usados`}</strong>
                  <span className="form-note">{day.format(new Date(i.created_at))}{i.created_by_name ? ` · criado por ${i.created_by_name}` : ''}</span>
                </span>
              </li>
            );
          })}
          {list.length === 0 && <li className="form-note">Nenhum convite ainda. Crie um acima e mande o código.</li>}
        </ul>
      )}
    </div>
  );
}
