import { useOnline } from '../lib/online';
import { Icon } from './icons';
import './primitives.css';

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div className="offline-banner" role="status">
      <Icon name="wifi-off" size={18} />
      <span>Sem internet. O que você registrar fica salvo neste aparelho.</span>
    </div>
  );
}
