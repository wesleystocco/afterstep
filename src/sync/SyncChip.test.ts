import { syncLabel, syncShort } from './SyncChip';

describe('syncLabel', () => {
  it('describes each state in pt-BR', () => {
    expect(syncLabel({ syncing: false, pending: 0 }, true)).toBe('Sincronizado');
    expect(syncLabel({ syncing: true, pending: 2 }, true)).toBe('Sincronizando…');
    expect(syncLabel({ syncing: false, pending: 3 }, true)).toBe('Aguardando envio · 3 itens');
    expect(syncLabel({ syncing: false, pending: 1 }, true)).toBe('Aguardando envio · 1 item');
    expect(syncLabel({ syncing: false, pending: 0, error: 'x' }, true)).toBe('Falha ao sincronizar · o app tenta de novo sozinho');
    expect(syncLabel({ syncing: false, pending: 2 }, false)).toBe('Sem internet · 2 itens aguardam envio');
    expect(syncLabel({ syncing: false, pending: 0 }, false)).toBe('Sem internet · salvo neste aparelho');
    expect(syncLabel({ syncing: false, pending: 2, waiting: ['meal_entries'] }, true)).toBe('Salvo no aparelho · parte aguarda o servidor');
  });
});

describe('syncShort (celular)', () => {
  it('fits in a small chip, keeping what matters', () => {
    expect(syncShort({ syncing: false, pending: 0 }, true)).toBe('Sincronizado');
    expect(syncShort({ syncing: false, pending: 1 }, false)).toBe('Offline · 1');
    expect(syncShort({ syncing: false, pending: 0 }, false)).toBe('Offline');
    expect(syncShort({ syncing: true, pending: 0 }, true)).toBe('Sincronizando');
    expect(syncShort({ syncing: false, pending: 0, error: 'x' }, true)).toBe('Falhou');
    expect(syncShort({ syncing: false, pending: 0, waiting: ['foods'] }, true)).toBe('No aparelho');
    expect(syncShort({ syncing: false, pending: 3 }, true)).toBe('3 na fila');
  });
});
