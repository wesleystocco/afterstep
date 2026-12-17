import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { GlassCard } from '../ui/GlassCard';
import { cachedCard, saveCard } from './card';

/** Só para professor: o que os alunos veem dele na academia, além do nome e da foto. */
export function CoachProfileCard() {
  const card = useLiveQuery(cachedCard, []);
  const [bio, setBio] = useState('');
  const [cref, setCref] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (card) { setBio(card.bio ?? ''); setCref(card.cref ?? ''); } }, [card?.bio, card?.cref]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    setBusy(true); setMsg(null);
    const r = await saveCard({ bio, cref });
    setMsg(r.ok ? { ok: true, text: 'Perfil de professor salvo' } : { ok: false, text: r.error });
    setBusy(false);
  }

  return (
    <GlassCard className="profile__coach">
      <h2 className="profile__h2">Perfil de professor</h2>
      <p className="form-note">Os alunos da academia veem seu nome, foto, apresentação e CREF.</p>
      <label className="field" htmlFor="coach-bio">
        <span className="field__label">Apresentação para os alunos</span>
        <textarea id="coach-bio" className="field__input field__input--area" rows={3} maxLength={280} value={bio} aria-describedby="coach-bio-count"
          placeholder="Ex.: Hipertrofia, mobilidade e volta aos treinos depois de lesão." onChange={(e) => setBio(e.target.value)} />
      </label>
      <span id="coach-bio-count" className="form-note profile__count">{bio.length} de 280 letras</span>
      <Field id="coach-cref" label="CREF (opcional)" value={cref} maxLength={24} onChange={(e) => setCref(e.target.value)} />
      {msg && <p className={msg.ok ? 'form-success' : 'form-error'} role="status">{msg.text}</p>}
      <Button onClick={() => void save()} disabled={busy}>Salvar perfil de professor</Button>
    </GlassCard>
  );
}
