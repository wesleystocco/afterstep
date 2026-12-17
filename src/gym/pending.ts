// Quem lê o QR da recepção sem estar logado cai no login; o código da academia
// fica guardado nesta aba para preencher o cadastro ou voltar ao check-in depois.
const KEY = 'afterstep_gym_code';
const CHECKIN = /^\/academia\/checkin\/([A-Za-z0-9]{4,16})\/?$/;

export function rememberGymCode(path: string): void {
  const m = CHECKIN.exec(path);
  if (m) sessionStorage.setItem(KEY, m[1].toUpperCase());
}

export const pendingGymCode = (): string | null => sessionStorage.getItem(KEY);
export const clearPendingGymCode = (): void => sessionStorage.removeItem(KEY);

/** Para onde ir depois de entrar: o check-in pendente (uma vez só) ou a HOME. */
export function afterSignIn(): string {
  const code = pendingGymCode();
  clearPendingGymCode();
  return code ? `/academia/checkin/${code}` : '/';
}
