import { describe, expect, it } from 'vitest';
import { themeFromServer, themeToServer } from './theme';

describe('theme names', () => {
  it('maps the server "auto" to Follow phone and back', () => {
    expect(themeFromServer('auto')).toBe('system');
    expect(themeFromServer(null)).toBe('system');
    expect(themeFromServer('dark')).toBe('dark');
    expect(themeToServer('system')).toBe('auto');
    expect(themeToServer('light')).toBe('light');
  });
});
