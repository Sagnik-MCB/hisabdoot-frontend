import { describe, expect, it } from 'vitest';
import { alertMessage, withAlerts } from './alerts';

describe('alerts (HIS-38)', () => {
  it('describes each level', () => {
    expect(alertMessage('Watch', 'Food')).toBe('Food has used 75% of its estimate.');
    expect(alertMessage('Critical', 'Food')).toBe('Food has used 90% of its estimate.');
    expect(alertMessage('Exceeded', 'Food', -150000)).toContain('Pending saving change');
    expect(alertMessage('Exceeded', 'Food', 0)).toBe('Food went over its estimate.');
    expect(alertMessage('Overspend Risk', '')).toBe('An item may go over its estimate by month end.');
  });
  it('adds new alerts to the save toast', () => {
    expect(withAlerts('Entry saved', [], [])).toBe('Entry saved');
    expect(withAlerts('Entry saved', [{ item_id: 'a', level: 'Critical' }], [{ id: 'a', name: 'Food' }]))
      .toBe('Entry saved · Food: Critical (90% used)');
  });
});
