import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { NumbersPanel } from './NumbersPanel';

const thisYear = new Date().getFullYear();

function show(props: Parameters<typeof NumbersPanel>[0]) {
  return render(<MemoryRouter><NumbersPanel {...props} /></MemoryRouter>);
}

describe('Seus números em Corpo', () => {
  it('mostra IMC, kcal de manter, proteína e água e leva para Fórmulas', () => {
    show({ kg: 70, cm: 170, sex: 'masculino', birthYear: thisYear - 30, daysPerWeek: 4 });
    const panel = screen.getByRole('region', { name: 'Seus números' });
    expect(panel).toHaveTextContent('24,2');
    expect(panel).toHaveTextContent('Peso adequado');
    // Mifflin: 10*70 + 6,25*170 - 5*30 + 5 = 1617,5 → 1618; moderado (x1,55) = 2508
    expect(panel).toHaveTextContent('2.508');
    expect(panel).toHaveTextContent('112 a 154 g');
    expect(panel).toHaveTextContent('2,45 L');
    expect(screen.getByRole('link', { name: /Ver todas as fórmulas/ })).toHaveAttribute('href', '/formulas');
    expect(panel).toHaveTextContent(/estimativa/i);
  });

  it('sem altura, pede a altura em vez de inventar o IMC', () => {
    show({ kg: 70, cm: null, sex: 'feminino', birthYear: null, daysPerWeek: null });
    const panel = screen.getByRole('region', { name: 'Seus números' });
    expect(panel).toHaveTextContent(/Falta a altura/);
    expect(panel).not.toHaveTextContent('IMC');
    expect(panel).toHaveTextContent('2,45 L');
  });

  it('sem sexo ou idade, não mostra kcal mas mostra o resto', () => {
    show({ kg: 70, cm: 170, sex: null, birthYear: null, daysPerWeek: 3 });
    const panel = screen.getByRole('region', { name: 'Seus números' });
    expect(panel).toHaveTextContent('24,2');
    expect(panel).not.toHaveTextContent(/kcal/);
  });
});
