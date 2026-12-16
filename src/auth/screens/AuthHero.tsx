import { photoUrl } from '../../home/photos';
import './auth.css';

/** Topo das telas de entrada: a academia escura com luz verde, a marca em letra de cartaz e a frase curta. */
export function AuthHero({ subtitle }: { subtitle: string }) {
  return (
    <header className="auth-hero">
      <img className="auth-hero__photo" src={photoUrl('entrada')} alt="" decoding="async" />
      <p className="auth-hero__brand">AFTERSTEP</p>
      <p className="auth-hero__sub">{subtitle}</p>
    </header>
  );
}
