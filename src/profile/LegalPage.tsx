import { Link } from 'react-router-dom';
import { Screen } from '../ui/Screen';

export function LegalPage({ kind }: { kind: 'termos' | 'privacidade' }) {
  const title = kind === 'termos' ? 'Termos de uso' : 'Política de Privacidade';
  return (
    <Screen title={title}>
      <p className="form-note">Texto provisório da versão de teste, pendente de revisão jurídica.</p>
      {kind === 'termos' ? (
        <p>O AFTERSTEP está em fase de teste fechado. Os treinos e as sugestões do Coach são automáticos, não substituem
          um profissional de educação física ou de saúde, e podem conter erros. Você usa o app por sua conta e risco e pode
          excluir sua conta quando quiser.</p>
      ) : (
        <p>Guardamos seus dados de treino no seu aparelho e em um banco de dados na nuvem, ligados à sua conta. Só você vê
          esses dados; o administrador do teste vê apenas e-mail, datas e contagens. Dados opcionais ficam desligados até
          você permitir. Você pode exportar ou excluir tudo a pedido.</p>
      )}
      <Link to="/">Voltar</Link>
    </Screen>
  );
}
