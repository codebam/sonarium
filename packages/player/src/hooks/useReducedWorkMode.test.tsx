import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { useSettingsStore } from '../stores/settingsStore';
import { useReducedWorkMode } from './useReducedWorkMode';

const SETTING_ID = 'core.appearance.performanceMode';

describe('useReducedWorkMode', () => {
  beforeEach(() => {
    useSettingsStore.setState({
      definitions: {
        [SETTING_ID]: {
          id: 'appearance.performanceMode',
          title: 'Performance mode',
          category: 'appearance',
          kind: 'boolean',
          default: false,
        },
      },
      values: {},
      loaded: true,
    });
    delete document.documentElement.dataset.performance;
    document.documentElement.removeAttribute('data-power-save');
  });

  afterEach(() => {
    delete document.documentElement.dataset.performance;
    document.documentElement.removeAttribute('data-power-save');
  });

  it('tracks the performance setting reactively', async () => {
    const { result, unmount } = renderHook(() => useReducedWorkMode());
    expect(result.current).toBe(false);

    act(() => {
      useSettingsStore.setState({ values: { [SETTING_ID]: true } });
    });
    await waitFor(() => expect(result.current).toBe(true));

    act(() => {
      useSettingsStore.setState({ values: { [SETTING_ID]: false } });
    });
    await waitFor(() => expect(result.current).toBe(false));
    unmount();
  });

  it('turns on for the power-save and performance attributes', async () => {
    const { result, unmount } = renderHook(() => useReducedWorkMode());
    expect(result.current).toBe(false);

    act(() => {
      document.documentElement.setAttribute('data-power-save', 'true');
    });
    await waitFor(() => expect(result.current).toBe(true));

    act(() => {
      document.documentElement.removeAttribute('data-power-save');
      document.documentElement.dataset.performance = 'true';
    });
    await waitFor(() => expect(result.current).toBe(true));

    act(() => {
      document.documentElement.dataset.performance = 'false';
    });
    await waitFor(() => expect(result.current).toBe(false));
    unmount();
  });
});
