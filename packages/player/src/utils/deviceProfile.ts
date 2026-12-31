export type DeviceProfileInput = {
  userAgent?: string;
  manufacturer?: string | null;
  model?: string | null;
  device?: string | null;
  isLowRamDevice?: boolean;
  width?: number;
};

export type DeviceProfile = {
  isAndroid: boolean;
  isKyf42: boolean;
  isLowRam: boolean;
  isKeypadPhone: boolean;
  compactLayout: boolean;
  autoPerformanceMode: boolean;
};

const normalize = (value: string | null | undefined): string =>
  (value ?? '').trim().toLowerCase();

/**
 * Kyocera GRATINA KYF42 (stock or PonyDroidOS R). WebView usually carries the
 * model in the UA, and the native bridge can confirm it from Build.MODEL.
 */
export const isKyf42Device = (input: DeviceProfileInput): boolean => {
  const userAgent = input.userAgent ?? '';
  if (/\bKYF42\b/i.test(userAgent)) {
    return true;
  }
  const model = normalize(input.model);
  const device = normalize(input.device);
  const manufacturer = normalize(input.manufacturer);
  if (model === 'kyf42' || model.startsWith('kyf42')) {
    return true;
  }
  if (device === 'kyf42') {
    return true;
  }
  return manufacturer === 'kyocera' && model.includes('kyf42');
};

export const resolveDeviceProfile = (
  input: DeviceProfileInput = {},
): DeviceProfile => {
  const isAndroid = /Android/i.test(input.userAgent ?? '');
  const isKyf42 = isKyf42Device(input);
  const isLowRam = input.isLowRamDevice === true;
  const width = Number.isFinite(input.width) ? (input.width ?? 0) : 0;
  const compactLayout = isKyf42 || (width > 0 && width <= 360);
  return {
    isAndroid,
    isKyf42,
    isLowRam,
    isKeypadPhone: isKyf42,
    compactLayout,
    // KYF42 runs a 1 GB low-RAM Android Go config. Treat it like a low-RAM
    // device even if ActivityManager.isLowRamDevice() is false on a build.
    autoPerformanceMode: isLowRam || isKyf42,
  };
};

type ProfileBridge = {
  getManufacturer?: () => string;
  getDeviceModel?: () => string;
  isLowRamDevice?: () => boolean;
};

const readBridge = (): ProfileBridge | undefined => {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return window.SonariumAndroid as unknown as ProfileBridge | undefined;
};

export const detectDeviceProfile = (): DeviceProfile => {
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const width = typeof window !== 'undefined' ? window.innerWidth : 0;
  let manufacturer: string | undefined;
  let model: string | undefined;
  let isLowRamDevice: boolean | undefined;
  try {
    const bridge = readBridge();
    manufacturer = bridge?.getManufacturer?.();
    // Optional bridge method added by PonyDroidSupport integration.
    model = bridge?.getDeviceModel?.();
    isLowRamDevice = bridge?.isLowRamDevice?.();
  } catch {
    // Bridge can be missing during reload.
  }
  return resolveDeviceProfile({
    userAgent,
    manufacturer,
    model,
    isLowRamDevice,
    width,
  });
};

export const applyDeviceProfileToDocument = (
  profile: DeviceProfile,
  root: HTMLElement | null = typeof document !== 'undefined'
    ? document.documentElement
    : null,
): void => {
  if (!root) {
    return;
  }
  const setFlag = (name: string, enabled: boolean) => {
    if (enabled) {
      root.setAttribute(name, 'true');
    } else {
      root.removeAttribute(name);
    }
  };
  setFlag('data-kyf42', profile.isKyf42);
  setFlag('data-keypad', profile.isKeypadPhone);
  setFlag('data-low-ram', profile.isLowRam);
  setFlag('data-compact', profile.compactLayout);
};

export const initDeviceProfile = (): (() => void) => {
  if (typeof window === 'undefined') {
    return () => {};
  }
  const update = () => applyDeviceProfileToDocument(detectDeviceProfile());
  update();
  window.addEventListener('resize', update);
  window.addEventListener('orientationchange', update);
  return () => {
    window.removeEventListener('resize', update);
    window.removeEventListener('orientationchange', update);
  };
};
