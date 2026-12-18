import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { supabase } from '../lib/supabase';
import { getProfile } from '../profile/profile';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { GlassCard } from '../ui/GlassCard';
import { Icon, type IconName } from '../ui/icons';
import { Screen } from '../ui/Screen';
import { Sheet } from '../ui/Sheet';
import { Toggle } from '../ui/Toggle';
import {
  consentOptional, deleteAccount, deleteCategory, exportData, exportFileName, forgetLearned, setOptional, type OptionalKey,
} from './privacy';
import './privacy.css';

type Category = 'health' | 'body' | 'nutrition';
const PURPOSES: Array<{ key: OptionalKey; title: string; text: string; icon: IconName; deletes?: Category; unavailable?: boolean }> = [
  { key: 'health', title: 'Dados de saúde', text: 'Check-ins de sono, energia e dor; se você fuma ou bebe', icon: 'heart', deletes: 'health' },
  { key: 'body', title: 'Medidas corporais', text: 'Peso, medidas e avaliações', icon: 'ruler', deletes: 'body' },
  { key: 'nutrition', title: 'Nutrição', text: 'Refeições, metas e água', icon: 'droplet', deletes: 'nutrition' },
  { key: 'photos', title: 'Fotos de progresso', text: 'Indisponível nesta versão', icon: 'camera', unavailable: true },
  { key: 'learning', title: 'Aprendizado do app', text: 'Aprender com seus treinos neste aparelho', icon: 'sparkle' },
  { key: 'stats', title: 'Estatísticas de uso', text: 'Contagens anônimas para melhorar o app', icon: 'chart' },
];
const CATEGORY_TITLE: Record<Category, string> = { health: 'Dados de saúde', body: 'Medidas corporais', nutrition: 'Nutrição' };
const CATEGORY_WHAT: Record<Category, string> = {
  health: 'todos os check-ins',
  body: 'todas as medidas corporais',
  nutrition: 'todos os registros de água e de refeições',
};

type Confirm = { kind: 'category'; cat: Category } | { kind: 'learned' } | { kind: 'account' } | null;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function PrivacyScreen() {
  const navigate = useNavigate();
  const { email } = useAuth();
  const profile = useLiveQuery(async () => (await getProfile()) ?? null, []);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);

  const optional = consentOptional(profile ?? undefined);
  const close = () => { setConfirm(null); setTyped(''); };

  async function toggle(key: OptionalKey, on: boolean) {
    setError(null);
    try {
      await setOptional(key, on);
    } catch {
      setError('Não foi possível salvar a permissão. Tente novamente.');
    }
  }

  async function confirmAction() {
    if (!confirm) return;
    setBusy(true);
    setError(null);
    try {
      if (confirm.kind === 'category') {
        const n = await deleteCategory(confirm.cat);
        setStatus(`${plural(n, 'registro apagado', 'registros apagados')}.`);
      } else if (confirm.kind === 'learned') {
        const n = await forgetLearned();
        setStatus(`${plural(n, 'sugestão aceita apagada', 'sugestões aceitas apagadas')}.`);
      } else {
        const res = await deleteAccount(typed, email ?? '', async () => supabase.rpc('delete_my_account'));
        if (res === 'done') {
          try { await supabase.auth.signOut(); } catch { /* sessão já não existe */ }
          navigate('/entrar', { replace: true });
          return;
        }
        setError(res === 'failed' ? 'Não foi possível excluir a conta agora. Confira a internet e tente de novo.' : 'O e-mail não confere.');
        setBusy(false);
        return;
      }
      close();
    } catch {
      setError('Não foi possível concluir. Tente novamente.');
    }
    setBusy(false);
  }

  async function download() {
    const data = await exportData();
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFileName();
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus('Arquivo salvo no aparelho.');
  }

  const matches = email !== null && typed.trim().toLowerCase() === email.trim().toLowerCase();

  return (
    <Screen className="privacy">
      <header className="checkin__bar">
        <button type="button" className="checkin__back" aria-label="Voltar" onClick={() => navigate(-1)}><Icon name="chevron-left" /></button>
        <span className="checkin__title">Privacidade</span>
      </header>
      <p className="form-note privacy__intro">
        Você decide o que o AFTERSTEP guarda. Desligar corta o uso na hora; apagar os dados é um passo separado.
      </p>

      <div className="privacy__grid">
        <GlassCard className="privacy__list">
          {PURPOSES.map((p, i) => (
            <div className={`privacy__row${p.unavailable ? ' is-off' : ''}`} key={p.key} style={{ animationDelay: `${i * 50}ms` }}>
              <span className={`privacy__icon${optional[p.key] ? ' is-on' : ''}`} aria-hidden="true">
                <Icon name={p.icon} size={20} weight={optional[p.key] ? 'duotone' : 'regular'} />
              </span>
              <span className="privacy__text">
                <strong>{p.title}</strong>
                <span className="form-note">{p.text}</span>
                {p.deletes && (
                  <button
                    type="button" className="privacy__erase" aria-label={`Apagar dados de ${p.title}`}
                    onClick={() => { setStatus(null); setConfirm({ kind: 'category', cat: p.deletes! }); }}
                  >
                    Apagar dados
                  </button>
                )}
              </span>
              <Toggle label={p.title} checked={optional[p.key]} disabled={p.unavailable || profile === undefined} onChange={(on) => void toggle(p.key, on)} />
            </div>
          ))}
        </GlassCard>

        <div className="privacy__side">
          <GlassCard className="privacy__note">
            <Icon name="scan" size={20} />
            <span>Body Scan por foto não está disponível nesta versão.</span>
          </GlassCard>
          <p className="form-note privacy__credit">Base de alimentos: TACO 4ª edição (NEPA/UNICAMP, 2011), POF 2008-2009 (IBGE) e USDA FoodData Central (domínio público, nomes traduzidos), mais estimativas de receita marcadas como tal. As metas de nutrição são digitadas por você; o app não prescreve dieta.</p>
          {status && <p className="privacy__status" role="status">{status}</p>}
          {error && !confirm && <p className="form-error" role="alert">{error}</p>}
          <div className="privacy__actions">
            <Button variant="ghost" onClick={() => { setStatus(null); setConfirm({ kind: 'learned' }); }}>
              <Icon name="sparkle" size={18} /> Apagar o que o app aprendeu
            </Button>
            <Button variant="ghost" onClick={() => void download()}>
              <Icon name="arrow-right" size={18} /> Exportar meus dados
            </Button>
            <Button variant="danger" onClick={() => { setStatus(null); setConfirm({ kind: 'account' }); }}>
              <Icon name="trash" size={18} /> Excluir minha conta
            </Button>
          </div>
        </div>
      </div>

      <Sheet
        open={confirm !== null} onClose={close}
        title={confirm?.kind === 'account' ? 'Excluir minha conta' : confirm?.kind === 'learned' ? 'Apagar o que o app aprendeu?' : `Apagar ${confirm ? CATEGORY_TITLE[(confirm as { cat: Category }).cat] : ''}?`}
      >
        {confirm?.kind === 'category' && (
          <p className="form-note">Isto apaga {CATEGORY_WHAT[confirm.cat]}, aqui e na nuvem. A permissão continua como está. Não dá para desfazer.</p>
        )}
        {confirm?.kind === 'learned' && (
          <p className="form-note">O Coach esquece as sugestões que você aceitou e volta a sugerir só pelas regras. Seus treinos não mudam.</p>
        )}
        {confirm?.kind === 'account' && (
          <>
            <p className="form-note">Sua conta e todos os seus dados são excluídos para sempre: treinos, check-ins, água e medidas. Não dá para desfazer. Se quiser, exporte seus dados antes.</p>
            <Field id="confirm-email" label="Digite seu e-mail para confirmar" type="email" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
          </>
        )}
        {error && confirm && <p className="form-error" role="alert">{error}</p>}
        <div className="stack">
          <Button variant="danger" disabled={busy || (confirm?.kind === 'account' && !matches)} onClick={() => void confirmAction()}>
            {confirm?.kind === 'account' ? 'Excluir conta para sempre' : 'Apagar'}
          </Button>
          <Button variant="ghost" onClick={close}>Cancelar</Button>
        </div>
      </Sheet>
    </Screen>
  );
}
