import { describe, it, expect } from 'vitest';
import { AndroidBiometryStrength } from '@aparajita/capacitor-biometric-auth';
import { bioStrength, unlockBioLabel } from './actions';

describe('separate fingerprint and face unlock', () => {
  it('fingerprint only asks Android for a strong biometric', () => {
    expect(bioStrength({ finger: true, face: false })).toBe(AndroidBiometryStrength.strong);
    expect(unlockBioLabel({ finger: true, face: false })).toBe('Fingerprint');
  });
  it('face on allows weak biometrics', () => {
    expect(bioStrength({ finger: false, face: true })).toBe(AndroidBiometryStrength.weak);
    expect(unlockBioLabel({ finger: false, face: true })).toBe('Face');
  });
  it('both on', () => {
    expect(bioStrength({ finger: true, face: true })).toBe(AndroidBiometryStrength.weak);
    expect(unlockBioLabel({ finger: true, face: true })).toBe('Fingerprint or face');
  });
});
