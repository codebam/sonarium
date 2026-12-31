import { FC } from 'react';

import { useTranslation } from '@nuclearplayer/i18n';
import type { AlbumRef, ArtistRef, ProviderRef } from '@nuclearplayer/model';
import { FavoriteButton } from '@nuclearplayer/ui';

import { haptic } from '../services/androidMediaBridge';
import { useFavoritesStore } from '../stores/favoritesStore';

type ConnectedFavoriteButtonProps = {
  className?: string;
  'data-testid'?: string;
} & (
  | { type: 'album'; source: ProviderRef; data: Omit<AlbumRef, 'source'> }
  | { type: 'artist'; source: ProviderRef; data: Omit<ArtistRef, 'source'> }
);

export const ConnectedFavoriteButton: FC<ConnectedFavoriteButtonProps> = (
  props,
) => {
  const { t } = useTranslation('track');
  const { type, source, data, className, 'data-testid': testId } = props;

  const isFavorite = useFavoritesStore((s) =>
    type === 'album' ? s.isAlbumFavorite(source) : s.isArtistFavorite(source),
  );

  const handleToggle = () => {
    haptic('light');
    const store = useFavoritesStore.getState();
    if (type === 'album') {
      if (isFavorite) {
        void store.removeAlbum(source);
      } else {
        void store.addAlbum({ ...data, source });
      }
    } else {
      if (isFavorite) {
        void store.removeArtist(source);
      } else {
        void store.addArtist({ ...data, source });
      }
    }
  };

  return (
    <FavoriteButton
      isFavorite={isFavorite}
      onToggle={handleToggle}
      className={className}
      data-testid={testId}
      ariaLabelAdd={t('actions.addToFavorites')}
      ariaLabelRemove={t('actions.removeFromFavorites')}
    />
  );
};
