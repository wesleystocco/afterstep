import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { TabPanel, Tabs } from './Tabs';

const ITEMS = [['a', 'Resumo'], ['b', 'Alunos'], ['c', 'Marca']] as const;

function Demo() {
  const [tab, setTab] = useState<'a' | 'b' | 'c'>('a');
  return (
    <>
      <Tabs id="demo" label="Seções" items={ITEMS} value={tab} onChange={setTab} />
      <TabPanel id="demo" value={tab}><p>conteúdo {tab}</p></TabPanel>
    </>
  );
}

describe('Tabs', () => {
  it('leaves only the selected tab in the Tab order and ties it to its panel', () => {
    render(<Demo />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.tabIndex)).toEqual([0, -1, -1]);
    const panel = screen.getByRole('tabpanel');
    expect(tabs[0].getAttribute('aria-controls')).toBe(panel.id);
    expect(panel.getAttribute('aria-labelledby')).toBe(tabs[0].id);
    expect(panel.tabIndex).toBe(0);
  });

  it('moves with the arrow keys, wraps around, and Home/End jump to the ends', () => {
    render(<Demo />);
    const tab = (name: string) => screen.getByRole('tab', { name });
    tab('Resumo').focus();
    fireEvent.keyDown(tab('Resumo'), { key: 'ArrowRight' });
    expect(tab('Alunos').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tab('Alunos'));
    expect(screen.getByText('conteúdo b')).toBeTruthy();
    fireEvent.keyDown(tab('Alunos'), { key: 'End' });
    expect(document.activeElement).toBe(tab('Marca'));
    fireEvent.keyDown(tab('Marca'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(tab('Resumo'));
    fireEvent.keyDown(tab('Resumo'), { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(tab('Marca'));
    fireEvent.keyDown(tab('Marca'), { key: 'Home' });
    expect(tab('Resumo').getAttribute('aria-selected')).toBe('true');
  });

  it('selects on click like before', () => {
    render(<Demo />);
    fireEvent.click(screen.getByRole('tab', { name: 'Marca' }));
    expect(screen.getByText('conteúdo c')).toBeTruthy();
  });
});
