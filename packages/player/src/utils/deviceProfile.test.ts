import { describe, expect, it } from 'vitest';

import {
  applyDeviceProfileToDocument,
  isKyf42Device,
  resolveDeviceProfile,
} from './deviceProfile';

describe('isKyf42Device', () => {
  it('matches the model in the WebView user agent', () => {
    expect(
      isKyf42Device({
        userAgent:
          'Mozilla/5.0 (Linux; Android 11; KYF42 Build/RP1A; wv) AppleWebKit/537.36',
      }),
    ).toBe(true);
  });

  it('does not match other Kyocera models', () => {
    expect(
      isKyf42Device({
        userAgent: 'Mozilla/5.0 (Linux; Android 11; KYF31)',
        manufacturer: 'KYOCERA',
        model: 'KYF31',
        device: 'kyf31',
      }),
    ).toBe(false);
  });

  it('uses model and device identity when the UA has no model', () => {
    expect(isKyf42Device({ manufacturer: 'KYOCERA', model: 'KYF42' })).toBe(
      true,
    );
    expect(isKyf42Device({ device: 'kyf42' })).toBe(true);
  });
});

describe('resolveDeviceProfile', () => {
  it('marks KYF42 as a keypad phone with automatic performance mode', () => {
    const profile = resolveDeviceProfile({
      userAgent: 'Mozilla/5.0 (Linux; Android 11; KYF42)',
      width: 320,
    });
    expect(profile.isAndroid).toBe(true);
    expect(profile.isKyf42).toBe(true);
    expect(profile.isKeypadPhone).toBe(true);
    expect(profile.compactLayout).toBe(true);
    expect(profile.autoPerformanceMode).toBe(true);
  });

  it('keeps a regular Android phone in the normal layout', () => {
    const profile = resolveDeviceProfile({
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)',
      manufacturer: 'Google',
      model: 'Pixel 8',
      isLowRamDevice: false,
      width: 412,
    });
    expect(profile.isAndroid).toBe(true);
    expect(profile.isKyf42).toBe(false);
    expect(profile.isLowRam).toBe(false);
    expect(profile.compactLayout).toBe(false);
    expect(profile.autoPerformanceMode).toBe(false);
  });

  it('enables compact and performance modes on a low-RAM small screen', () => {
    const profile = resolveDeviceProfile({
      userAgent: 'Mozilla/5.0 (Linux; Android 11; small)',
      isLowRamDevice: true,
      width: 320,
    });
    expect(profile.isLowRam).toBe(true);
    expect(profile.compactLayout).toBe(true);
    expect(profile.autoPerformanceMode).toBe(true);
  });
});

describe('applyDeviceProfileToDocument', () => {
  it('sets and clears the root flags', () => {
    const root = document.createElement('html');
    applyDeviceProfileToDocument(
      resolveDeviceProfile({
        userAgent: 'Mozilla/5.0 (Linux; Android 11; KYF42)',
        width: 320,
      }),
      root,
    );
    expect(root.getAttribute('data-kyf42')).toBe('true');
    expect(root.getAttribute('data-keypad')).toBe('true');
    expect(root.getAttribute('data-compact')).toBe('true');

    applyDeviceProfileToDocument(resolveDeviceProfile({ width: 412 }), root);
    expect(root.hasAttribute('data-kyf42')).toBe(false);
    expect(root.hasAttribute('data-keypad')).toBe(false);
    expect(root.hasAttribute('data-compact')).toBe(false);
  });
});
