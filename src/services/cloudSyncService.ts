import { syncCoreMethods } from './cloudSync/syncCore';
import { syncCotizacionesMethods } from './cloudSync/syncCotizaciones';
import { syncTallerMethods } from './cloudSync/syncTaller';
import { syncPOSMethods } from './cloudSync/syncPOS';
import { syncCatalogosMethods } from './cloudSync/syncCatalogos';
import { syncFinanzasMethods } from './cloudSync/syncFinanzas';
import { syncWorkspaceMethods } from './cloudSync/syncWorkspace';

export {
  UUID_REGEX,
  ensureValidUuid,
  isPermanentDbError,
  type BalanceTaller,
  type OutboxSyncTask
} from './cloudSync/syncShared';

export const CloudSyncService = {
  ...syncCoreMethods,
  ...syncCotizacionesMethods,
  ...syncTallerMethods,
  ...syncPOSMethods,
  ...syncCatalogosMethods,
  ...syncFinanzasMethods,
  ...syncWorkspaceMethods
};
