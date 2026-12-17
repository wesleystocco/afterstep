import { syncLabel } from './SyncChip';

describe('syncLabel', () => {
  it('describes each state in pt-BR', () => {
    expect(syncLabel({ syncing: false, pending: 0 }, true)).toBe('Sincronizado');
    expect(syncLabel({ syncing: true, pending: 2 }, true)).toBe('Sincronizando…');
    expect(syncLabel({ syncing: false, pending: 3 }, true)).toBe('Aguardando envio · 3 itens');
    expect(syncLabel({ syncing: false, pending: 1 }, true)).toBe('Aguardando envio · 1 item');
    expect(syncLabel({ syncing: false, pending: 0, error: 'x' }, true)).toBe('Falha ao sincronizar');
    expect(syncLabel({ syncing: false, pending: 2 }, false)).toBe('Sem internet · 2 itens aguardam envio');
    expect(syncLabel({ syncing: false, pending: 0 }, false)).toBe('Sem internet · salvo neste aparelho');
    expect(syncLabel({ syncing: false, pending: 2, waiting: ['meal_entries'] }, true)).toBe('Salvo no aparelho · parte aguarda o servidor');
  });
});
