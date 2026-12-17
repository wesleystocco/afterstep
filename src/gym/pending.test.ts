import { afterSignIn, clearPendingGymCode, pendingGymCode, rememberGymCode } from './pending';

beforeEach(() => sessionStorage.clear());

describe('gym code from a scanned QR, kept across sign-in', () => {
  it('remembers the code when the QR link opens without an account', () => {
    rememberGymCode('/academia/checkin/ab12cd34');
    expect(pendingGymCode()).toBe('AB12CD34');
  });
  it('ignores other pages', () => {
    rememberGymCode('/treino');
    expect(pendingGymCode()).toBeNull();
  });
  it('sends the person back to the check-in after signing in, once', () => {
    rememberGymCode('/academia/checkin/AB12CD34');
    expect(afterSignIn()).toBe('/academia/checkin/AB12CD34');
    expect(afterSignIn()).toBe('/');
  });
  it('can be cleared after signing up with it', () => {
    rememberGymCode('/academia/checkin/AB12CD34');
    clearPendingGymCode();
    expect(pendingGymCode()).toBeNull();
  });
});
