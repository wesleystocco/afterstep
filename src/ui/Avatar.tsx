import './avatar.css';

/** Iniciais do nome (ou a primeira letra do e-mail) para quem ainda não pôs foto. */
export const initials = (name: string | null | undefined, email?: string | null): string => {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length) return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
  return (email || '?')[0].toUpperCase();
};

/** Foto redonda da pessoa; sem foto, as iniciais na cor da marca. */
export function Avatar({ src, name, size = 40, alt = '', className = '' }: {
  src?: string | null; name?: string | null; size?: number; alt?: string; className?: string;
}) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.38) };
  return src
    ? <img className={`avatar ${className}`} src={src} alt={alt} width={size} height={size} style={style} />
    : <span className={`avatar avatar--initials ${className}`} style={style} aria-hidden={alt ? undefined : true}>{initials(name)}</span>;
}
