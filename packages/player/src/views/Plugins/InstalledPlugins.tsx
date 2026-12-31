import { FC } from 'react';

import { ScrollableArea } from '@nuclearplayer/ui';

import { PluginState, usePluginStore } from '../../stores/pluginStore';
import { ConnectedPluginItem } from './ConnectedPluginItem';
import { InstalledPluginsEmptyState } from './InstalledPluginsEmptyState';

type InstalledPluginsProps = {
  onGoToStore: () => void;
};

const InstalledPluginsContent: FC<{
  plugins: PluginState[];
  onGoToStore: () => void;
}> = ({ plugins, onGoToStore }) => {
  if (plugins.length === 0) {
    return <InstalledPluginsEmptyState onGoToStore={onGoToStore} />;
  }

  return (
    <ScrollableArea className="min-h-0 flex-1 overflow-hidden">
      <div className="flex flex-col gap-4 overflow-visible px-2 py-2">
        {plugins.map((plugin) => (
          <ConnectedPluginItem key={plugin.metadata.id} plugin={plugin} />
        ))}
      </div>
    </ScrollableArea>
  );
};

export const InstalledPlugins: FC<InstalledPluginsProps> = ({
  onGoToStore,
}) => {
  const store = usePluginStore();
  const plugins = store.getAllPlugins();

  return (
    <InstalledPluginsContent plugins={plugins} onGoToStore={onGoToStore} />
  );
};
