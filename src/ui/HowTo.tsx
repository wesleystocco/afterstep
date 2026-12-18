import { Icon } from './icons';
import './howto.css';

/** Busca de vídeos do exercício pelo nome: só o nome sai do app, nada da pessoa. */
export function howToUrl(name: string): string {
  const q = `como fazer ${name.toLowerCase()} execução correta`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q).replace(/%20/g, '+')}`;
}

/** "Ver como fazer": para quem está começando, vídeos do exercício numa aba nova. */
export function HowTo({ name, compact = false }: { name: string; compact?: boolean }) {
  return (
    <a className={`howto${compact ? ' howto--compact' : ''}`} href={howToUrl(name)} target="_blank" rel="noopener noreferrer"
      aria-label={`Ver como fazer ${name} (abre o YouTube)`}>
      <Icon name="play" size={compact ? 12 : 14} weight="fill" />
      <span>Ver como fazer</span>
    </a>
  );
}
