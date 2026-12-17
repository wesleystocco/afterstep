import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Icon } from '../ui/icons';
import { initials } from '../ui/Avatar';
import { cachedCard, imageToDataUrl, saveCard } from './card';

/** A foto no topo do Perfil: tocar troca, e dá para remover. A imagem é reduzida no aparelho antes de subir. */
export function PhotoEditor({ name, email }: { name: string | null | undefined; email: string | null | undefined }) {
  const card = useLiveQuery(cachedCard, []);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true); setMsg(null);
    try {
      const avatar = await imageToDataUrl(file);
      const r = await saveCard({ avatar });
      setMsg(r.ok ? { ok: true, text: 'Foto salva' } : { ok: false, text: r.error });
    } catch {
      setMsg({ ok: false, text: 'Não deu para abrir essa imagem. Tente outra foto.' });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true); setMsg(null);
    const r = await saveCard({ avatar: '' });
    setMsg(r.ok ? { ok: true, text: 'Foto removida' } : { ok: false, text: r.error });
    setBusy(false);
  }

  return (
    <div className="profile__photo">
      <label className={`profile__photo-pick${busy ? ' is-busy' : ''}`}>
        {card?.avatar
          ? <img className="profile__avatar profile__avatar--img" src={card.avatar} alt="Sua foto" />
          : <span className="profile__avatar" aria-hidden="true">{initials(name, email)}</span>}
        <span className="profile__photo-badge" aria-hidden="true"><Icon name="camera" size={16} weight="bold" /></span>
        <input type="file" accept="image/*" className="sr-only" aria-label="Escolher foto de perfil" disabled={busy}
          onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {card?.avatar && <button type="button" className="text-btn text-btn--muted" onClick={() => void remove()} disabled={busy}>Remover foto</button>}
      {msg && <p className={msg.ok ? 'form-success' : 'form-error'} role="status">{msg.text}</p>}
    </div>
  );
}
