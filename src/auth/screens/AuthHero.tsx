import { Icon } from '../../ui/icons';
import './auth.css';

/** Topo das telas de entrada: marca, frase curta e um anel com brilho. */
export function AuthHero({ subtitle }: { subtitle: string }) {
  return (
    <header className="auth-hero">
      <span className="auth-hero__orb" aria-hidden="true">
        <span className="auth-hero__ring" />
        <Icon name="dumbbell" size={40} weight="duotone" />
      </span>
      <p className="auth-hero__brand">AFTERSTEP</p>
      <p className="auth-hero__sub">{subtitle}</p>
    </header>
  );
}
