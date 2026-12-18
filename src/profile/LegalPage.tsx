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
        <>
          <p>Guardamos seus dados no seu aparelho e em um banco de dados na nuvem, ligados à sua conta. O administrador do teste
            vê apenas e-mail, datas e contagens. Check-in, medidas e nutrição ficam desligados até você permitir.</p>
          <p>Em "Sobre você" guardamos sexo, ano de nascimento, condicionamento e foco do treino para ajustar treino e
            fórmulas. Altura e peso só com a permissão Medidas; se você fuma ou bebe, só com a permissão Dados de saúde, e
            sempre com a opção "Prefiro não dizer". Academia, professor e administrador não veem nada disso.</p>
          <p>Se você entrar numa academia pelo app: o professor só vê seus treinos (data, ficha, séries e maior carga) se você
            ligar "Compartilhar meus treinos com professores", e pode desligar quando quiser. O dono da academia vê nome, foto,
            datas e contagens; ele nunca vê carga, medidas, nutrição nem check-in.</p>
          <p>Você pode exportar tudo num arquivo ou excluir a conta em Perfil, Privacidade e permissões.</p>
        </>
      )}
      <Link to="/">Voltar</Link>
    </Screen>
  );
}
