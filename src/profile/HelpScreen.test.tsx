import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { HelpScreen } from './HelpScreen';

it('explains each part of the app in its own section, all closed at first', () => {
  render(<MemoryRouter><HelpScreen /></MemoryRouter>);
  expect(screen.getByRole('heading', { level: 1, name: 'Como o app funciona' })).toBeTruthy();
  const titles = screen.getAllByTestId('help-topic').map((d) => d.querySelector('summary')?.textContent);
  expect(titles).toEqual([
    'Como a carga muda',
    'Montar meu treino',
    'Sem internet',
    'Nutrição',
    'Academia: quem vê o quê',
    'Seus dados',
  ]);
  for (const d of screen.getAllByTestId('help-topic')) expect((d as HTMLDetailsElement).open).toBe(false);
});

it('says the load rules with the real numbers the coach uses', async () => {
  render(<MemoryRouter><HelpScreen /></MemoryRouter>);
  const topic = screen.getAllByTestId('help-topic')[0];
  await userEvent.click(within(topic).getByText('Como a carga muda'));
  expect(topic.textContent).toContain('2,5 kg');
  expect(topic.textContent).toContain('1 kg');
  expect(topic.textContent).toContain('14 dias');
});

it('tells the gym owner never sees loads, measurements, nutrition or check-ins', async () => {
  render(<MemoryRouter><HelpScreen /></MemoryRouter>);
  const topic = screen.getAllByTestId('help-topic')[4];
  expect(topic.textContent).toMatch(/dono .*nunca vê carga, medidas, nutrição nem check-in/);
  expect(topic.textContent).toContain('Compartilhar meus treinos com professores');
});

it('links to the screens it talks about', () => {
  render(<MemoryRouter><HelpScreen /></MemoryRouter>);
  const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
  expect(hrefs).toEqual(expect.arrayContaining(['/treino/montar', '/privacidade', '/academia', '/nutricao/cardapio']));
});

it('never calls the coach an AI', () => {
  const { container } = render(<MemoryRouter><HelpScreen /></MemoryRouter>);
  expect(container.textContent).not.toMatch(/\bIA\b|intelig[eê]ncia artificial|rede neural/i);
});

it('opens the topic named in the link (?abrir=carga)', () => {
  render(<MemoryRouter initialEntries={['/ajuda?abrir=carga']}><HelpScreen /></MemoryRouter>);
  const [carga, ...rest] = screen.getAllByTestId('help-topic') as HTMLDetailsElement[];
  expect(carga.open).toBe(true);
  expect(rest.every((d) => !d.open)).toBe(true);
});
