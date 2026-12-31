import { mockIPC } from '@tauri-apps/api/mocks';
import { screen } from '@testing-library/react';

import { resetInMemoryTauriStore } from '../../test/utils/inMemoryTauriStore';
import { PluginsWrapper } from './Plugins.test-wrapper';

const mockCopyDirRecursive = () =>
  mockIPC((cmd) => {
    if (cmd === 'copy_dir_recursive') {
      return true;
    }
  });

describe('Plugins view', () => {
  beforeEach(() => {
    resetInMemoryTauriStore();
    mockCopyDirRecursive();
  });

  it('(Snapshot) renders the plugins view', async () => {
    const component = (await PluginsWrapper.mount()).getByRole('dialog');
    expect(component).toMatchSnapshot();
  });

  it('shows empty state when no plugins are installed', async () => {
    await PluginsWrapper.mount();

    expect(PluginsWrapper.installedEmptyState).toBeInTheDocument();
    expect(PluginsWrapper.installedEmptyState).toHaveTextContent(
      'No plugins installed',
    );
  });

  it('switches to the Store tab when the empty state action is clicked', async () => {
    await PluginsWrapper.mount();

    await PluginsWrapper.installedEmptyStateAction.click();

    expect(
      screen.getByRole('tab', { name: 'Store', selected: true }),
    ).toBeInTheDocument();
  });
});
