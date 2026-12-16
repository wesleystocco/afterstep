import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { pickToday } from '../home/today';
import { bodyEnabled, getProfile, isEnabled, nutritionEnabled } from '../profile/profile';
import { listRoutines } from '../train/routines';
import { addWater, localDay } from '../water/water';
import { mealLabel, mealNow } from '../nutrition/nutrition';
import { Icon, type IconName } from './icons';
import { Sheet } from './Sheet';
import './primitives.css';

function Row({ icon, title, subtitle, tone, onClick }: { icon: IconName; title: string; subtitle: string; tone: string; onClick: () => void }) {
  return (
    <button type="button" className="quickadd__row" onClick={onClick}>
      <span className="quickadd__icon" style={{ ['--tone' as string]: tone }}><Icon name={icon} /></span>
      <span className="quickadd__text"><strong>{title}</strong><span>{subtitle}</span></span>
      <Icon name="chevron-right" size={18} />
    </button>
  );
}

export function QuickAddSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const profile = useLiveQuery(() => getProfile(), []);
  const today = useLiveQuery(async () => pickToday(await listRoutines(), new Date().getDay()) ?? null, []);

  async function water() {
    // Sem a permissão Nutrição nada é gravado: a tela Água pede o consentimento primeiro.
    if (nutritionEnabled(await getProfile())) await addWater(250);
    onClose();
    navigate('/agua');
  }

  return (
    <Sheet open={open} onClose={onClose} title="Adicionar">
      <div className="stack">
        <Row
          icon="dumbbell" tone="var(--lime)" title="Começar treino" subtitle={today ? today.name : 'Escolha uma ficha'}
          onClick={() => { onClose(); navigate(today ? `/treino/ficha/${today.id}` : '/treino'); }}
        />
        {nutritionEnabled(profile) && (
          <Row
            icon="food" tone="var(--orange)" title="Registrar refeição" subtitle={`${mealLabel(mealNow())} · buscar alimento`}
            onClick={() => { onClose(); navigate(`/nutricao/adicionar/${mealNow()}?dia=${localDay()}`); }}
          />
        )}
        {nutritionEnabled(profile) && (
          <Row icon="droplet" tone="var(--cyan)" title="Registrar água" subtitle="+250 ml com um toque" onClick={water} />
        )}
        {bodyEnabled(profile) && (
          <Row
            icon="ruler" tone="var(--violet)" title="Registrar medidas" subtitle="Peso e medidas corporais"
            onClick={() => { onClose(); navigate('/corpo/medir'); }}
          />
        )}
        {isEnabled(profile, 'health') && (
          <Row
            icon="heart" tone="var(--violet)" title="Fazer check-in" subtitle="Sono, energia, dor e humor · 20 s"
            onClick={() => { onClose(); navigate('/checkin'); }}
          />
        )}
      </div>
    </Sheet>
  );
}
