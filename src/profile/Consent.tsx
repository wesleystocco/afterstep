import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Consent as ConsentValue } from '../db/types';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { Screen } from '../ui/Screen';
import { Toggle } from '../ui/Toggle';
import { defaultConsent, saveProfile } from './profile';
import './profile.css';

type Optional = keyof ConsentValue['optional'];

const OPTIONS: Array<{ key: Optional; title: string; text: string }> = [
  { key: 'health', title: 'Dados de saúde', text: 'Check-ins de sono, energia e dor; se você fuma ou bebe' },
  { key: 'body', title: 'Medidas corporais', text: 'Peso, medidas e avaliações' },
  { key: 'nutrition', title: 'Nutrição', text: 'Alimentos, metas e água' },
  { key: 'photos', title: 'Fotos de progresso', text: 'Só para você, em área privada' },
  { key: 'learning', title: 'Aprendizado do app', text: 'Aprender com seus treinos' },
];

export function Consent() {
  const navigate = useNavigate();
  const [optional, setOptional] = useState(defaultConsent().optional);

  async function next() {
    await saveProfile({ consent: { ...defaultConsent(), optional } });
    navigate('/bem-vindo', { replace: true });
  }

  return (
    <Screen title="Você decide o que guardamos">
      <p className="form-note">Tudo o que é opcional começa desligado. Você pode mudar quando quiser em Privacidade.</p>
      <GlassCard className="consent__list">
        <div className="consent__row">
          <div>
            <strong>Dados de treino</strong>
            <div className="form-note">Para montar e registrar suas fichas</div>
          </div>
          <span className="consent__required">Necessário</span>
        </div>
        {OPTIONS.map((o) => (
          <div className="consent__row" key={o.key}>
            <div>
              <strong>{o.title}</strong>
              <div className="form-note">{o.text}</div>
            </div>
            <Toggle label={o.title} checked={optional[o.key] === true}
              onChange={(v) => setOptional((cur) => ({ ...cur, [o.key]: v }))} />
          </div>
        ))}
      </GlassCard>
      <GlassCard className="consent__beta" role="note">
        <strong>Versão de teste</strong>
        <p className="form-note">
          Os dados de saúde que você registrar ficam no seu aparelho e na nuvem do projeto. Convidamos só pessoas
          conhecidas. Você pode excluir sua conta quando quiser.
        </p>
      </GlassCard>
      <p className="form-note">
        Ao continuar, você aceita os <Link to="/termos">Termos</Link> e a{' '}
        <Link to="/privacidade-politica">Política de Privacidade</Link>.
      </p>
      <Button onClick={next}>Continuar</Button>
    </Screen>
  );
}
