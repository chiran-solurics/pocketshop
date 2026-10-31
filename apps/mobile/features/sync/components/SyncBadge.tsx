import { useTranslation } from '@/shared/i18n';
import { Badge } from '@/shared/ui';

import { useSyncStore } from '../store/syncStore';

export function SyncBadge() {
  const { t } = useTranslation();
  const { online, pendingCount } = useSyncStore();
  if (!online) return <Badge label={t('sync.offline')} variant="grey" />;
  if (pendingCount > 0) return <Badge label={t('sync.waiting', { count: pendingCount })} variant="amber" />;
  return <Badge label={t('sync.synced')} variant="green" />;
}
