import { iosHintVisible } from './InstallHint';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36';

describe('iosHintVisible', () => {
  it('shows on iPhone Safari when not installed and not dismissed', () => {
    expect(iosHintVisible(IPHONE, false, false)).toBe(true);
  });
  it('hides when the app is already installed (standalone)', () => {
    expect(iosHintVisible(IPHONE, true, false)).toBe(false);
  });
  it('hides after the user dismissed it', () => {
    expect(iosHintVisible(IPHONE, false, true)).toBe(false);
  });
  it('hides on Android and desktop', () => {
    expect(iosHintVisible(ANDROID, false, false)).toBe(false);
    expect(iosHintVisible('Mozilla/5.0 (Windows NT 10.0) Chrome/120', false, false)).toBe(false);
  });
});
