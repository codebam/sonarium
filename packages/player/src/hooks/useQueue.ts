import { useMemo } from 'react';

import { orderQueueItems } from '../stores/queue/playOrder';
import { useQueueStore } from '../stores/queue/queueStore';
import { useSettingsStore } from '../stores/settingsStore';

// You can't replace this with lodash pick because it causes infinite re-renders
export const useQueue = () => {
  const items = useQueueStore((state) => state.items);
  const currentIndex = useQueueStore((state) => state.currentIndex);
  const playOrder = useQueueStore((state) => state.playOrder);
  const playCursor = useQueueStore((state) => state.playCursor);
  const shuffleEnabled = useSettingsStore((state) =>
    Boolean(state.getValue('core.playback.shuffle')),
  );

  const shuffled = shuffleEnabled && playOrder.length > 0;

  const orderedItems = useMemo(
    () => (shuffled ? orderQueueItems(items, playOrder) : items),
    [shuffled, items, playOrder],
  );

  const orderedIndex = shuffled
    ? Math.min(Math.max(0, playCursor), Math.max(0, orderedItems.length - 1))
    : currentIndex;

  return useMemo(
    () => ({ items: orderedItems, currentIndex: orderedIndex }),
    [orderedItems, orderedIndex],
  );
};
