import {
  ActivityIcon,
  BlocksIcon,
  NewspaperIcon,
  PaletteIcon,
  ScrollTextIcon,
} from 'lucide-react';
import { ReactNode } from 'react';

import { useTranslation } from '@nuclearplayer/i18n';
import { SettingsNavigationSection } from '@nuclearplayer/ui';

import { haptic } from '../services/androidMediaBridge';
import { useSettingsModalStore } from '../stores/settingsModalStore';
import { LibraryHealth } from '../views/LibraryHealth/LibraryHealth';
import { Logs } from '../views/Logs/Logs';
import { Plugins } from '../views/Plugins/Plugins';
import { Settings } from '../views/Settings/Settings';
import { useSettingsGroups } from '../views/Settings/useSettingsGroups';
import { Themes } from '../views/Themes/Themes';
import { WhatsNew } from '../views/WhatsNew';

const APP_TABS = [
  {
    id: 'app-plugins',
    labelKey: 'plugins.title',
    icon: <BlocksIcon />,
    view: <Plugins />,
  },
  {
    id: 'themes',
    labelKey: 'themes.title',
    icon: <PaletteIcon />,
    view: <Themes />,
  },
  {
    id: 'whats-new',
    labelKey: 'whats-new.title',
    icon: <NewspaperIcon />,
    view: <WhatsNew />,
  },
  {
    id: 'logs',
    labelKey: 'logs.title',
    icon: <ScrollTextIcon />,
    view: <Logs />,
  },
  {
    id: 'library-health',
    labelKey: 'navigation.libraryHealth',
    icon: <ActivityIcon />,
    view: <LibraryHealth />,
  },
];

type SettingsNavigation = {
  sections: SettingsNavigationSection[];
  content: ReactNode;
};

export const useSettingsNavigation = (): SettingsNavigation => {
  const { t } = useTranslation('preferences');
  const { activeItemId, selectItem } = useSettingsModalStore();
  const settingsGroups = useSettingsGroups();
  const activeTab = APP_TABS.find((tab) => tab.id === activeItemId);
  const highlightedItemId = activeItemId ?? settingsGroups[0]?.name ?? null;
  const selectItemWithHaptic = (id: string) => {
    haptic('light');
    selectItem(id);
  };

  return {
    sections: [
      {
        id: 'general',
        label: t('navigation.general'),
        items: settingsGroups.map((group) => ({
          id: group.name,
          label:
            group.name === 'plugins'
              ? t('navigation.pluginSettings')
              : t(`${group.name}.title`, group.name),
        })),
        activeItemId: highlightedItemId,
        onSelect: selectItemWithHaptic,
      },
      {
        id: 'app',
        label: t('navigation.app'),
        items: APP_TABS.map((tab) => ({
          id: tab.id,
          label: t(tab.labelKey),
          icon: tab.icon,
        })),
        activeItemId: highlightedItemId,
        onSelect: selectItemWithHaptic,
      },
    ],
    content: activeTab?.view ?? <Settings />,
  };
};
