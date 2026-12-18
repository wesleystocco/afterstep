import { useState, type CSSProperties } from 'react';
import { imageToDataUrl } from '../profile/card';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import type { Result } from '../admin/admin';
import { setBrand } from './api';
import { hexToRgb, PALETTES, paletteOf } from './gym';
import { GymMark } from './GymMark';

/** Logo: até 512 px no lado maior, sem cortar (logos nem sempre são quadrados). */
const LOGO_SIZE = 512;
const LOGO_MAX_CHARS = 250000;

export interface BrandGym { name: string; palette?: string | null; brand_color?: string | null; logo_url?: string | null }
type Save = (name: string, palette: string, logo?: string) => Promise<Result<void>>;

/**
 * Aba "Marca" do dono: nome, logo enviado do aparelho e uma das paletas prontas, com prévia ao vivo.
 * O admin do app usa o mesmo editor para qualquer academia, passando o próprio save.
 */
export function OwnerBrand({ gym, save = setBrand, savedText = 'Marca salva. Os membros veem na próxima vez que abrirem o app.', idPrefix = 'brand' }: {
  gym: BrandGym; save?: Save; savedText?: string; idPrefix?: string;
}) {
  const [name, setName] = useState(gym.name);
  const [palette, setPalette] = useState(paletteOf(gym).key);
  /** undefined: mantém o logo atual; '': tira; data:image: troca. */
  const [logo, setLogo] = useState<string | undefined>(undefined);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const shownLogo = logo === undefined ? gym.logo_url ?? null : logo || null;
  const p = PALETTES.find((x) => x.key === palette)!;
  const preview = { '--lime': p.main, '--lime-rgb': hexToRgb(p.main), '--violet-light': p.accent } as CSSProperties;
  const valid = name.trim().length >= 2;

  async function pickLogo(file: File | undefined) {
    if (!file) return;
    setMsg(null);
    try {
      setLogo(await imageToDataUrl(file, LOGO_SIZE, LOGO_MAX_CHARS, false));
    } catch {
      setMsg({ ok: false, text: 'Não deu para abrir essa imagem. Use PNG, JPG ou WebP.' });
    }
  }

  return (
    <form className="owner__stack" onSubmit={async (e) => {
      e.preventDefault();
      if (!valid) return;
      setBusy(true);
      const r = await save(name.trim(), palette, logo);
      setMsg(r.ok ? { ok: true, text: savedText } : { ok: false, text: r.error });
      if (r.ok) setLogo(undefined);
      setBusy(false);
    }}>
      <GlassCard className="brand-preview" style={preview}>
        <span className="brand-preview__top">
          <GymMark gym={{ name: name || gym.name, logo_url: shownLogo }} size={48} />
          <span><strong>{name || gym.name}</strong><small>Assim o app aparece para os membros</small></span>
        </span>
        <span className="brand-preview__hud" aria-hidden="true">
          <span className="brand-preview__ring"><span>72%</span></span>
          <span className="brand-preview__bars"><i /><i /><i /><i /><i /></span>
          <span className="brand-preview__btn">Começar treino</span>
        </span>
      </GlassCard>

      <Field id={`${idPrefix}-name`} label="Nome da academia" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />

      <fieldset className="owner__colors">
        <legend>Paleta de cores</legend>
        <div className="palettes" role="radiogroup" aria-label="Paleta de cores">
          {PALETTES.map((x) => (
            <button key={x.key} type="button" role="radio" aria-checked={x.key === palette}
              className={`palette${x.key === palette ? ' is-on' : ''}`} onClick={() => setPalette(x.key)}>
              <span className="palette__dots" aria-hidden="true"><i style={{ background: x.main }} /><i style={{ background: x.accent }} /></span>
              <span>{x.name}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="brand-logo">
        <span className="field__label">Logo</span>
        <div className="brand-logo__row">
          <label className="pill-link brand-logo__pick">
            <Icon name="camera" size={16} />{shownLogo ? 'Trocar logo' : 'Enviar logo'}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Enviar logo" onChange={(e) => { void pickLogo(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          {shownLogo && <button type="button" className="text-btn text-btn--muted" onClick={() => setLogo('')}>Tirar logo</button>}
        </div>
        <p className="form-note">PNG com fundo transparente fica melhor. Sem logo, o app usa a inicial do nome na cor da paleta.</p>
      </div>

      {msg && <p className={msg.ok ? 'form-success' : 'form-error'} role="status">{msg.text}</p>}
      <Button type="submit" disabled={!valid || busy}>Salvar marca</Button>
    </form>
  );
}
