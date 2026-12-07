/**
 * Values exposed to the browser that must reflect container/runtime env.
 * Read via `getPublicRuntimeConfigFromEnv()` on the server (request/build) or
 * `PublicRuntimeConfigProvider` on the client.
 */

import { getProcessEnv } from '@/lib/config/safe-process-env';
import { getSkahaBaseUrl } from '@/lib/config/skaha-config';
import {
  STORAGE_MANAGEMENT_URL,
  GROUP_MANAGEMENT_URL,
  DATA_PUBLICATION_URL,
  SCIENCE_PORTAL_URL,
  CADC_SEARCH_URL,
  OPENSTACK_CLOUD_URL,
  CERTIFICATE_BASE_URL,
} from '@/lib/config/site-config';

export type ServiceNavUrls = {
  storageManagement: string;
  groupManagement: string;
  dataPublication: string;
  /** Canonical URL of this Science Portal deployment (Services menu). */
  sciencePortal: string;
  cadcSearch: string;
  openstackCloud: string;
};

export type PublicRuntimeConfig = {
  basePath: string;
  useCanfar: boolean;
  /**
   * Reserved feature-flag plumbing for future experimental rollouts. Read from
   * `NEXT_PUBLIC_EXPERIMENTAL`. No code currently gates on this — the resource
   * sliders (previously experimental) are now the only resource UI. Keep the
   * field so existing deployments can flip the env var in advance, and so new
   * experiments have a place to wire in.
   */
  experimental: boolean;
  apiTimeout: number;
  devtools: boolean;
  serviceUrls: ServiceNavUrls;
  /** Cred service base (scheme + host + path). CANFAR "Obtain Certificate" uses `/generate`. */
  certificateUrl: string;
  /** Skaha API base for the active auth mode (CANFAR or SRC), e.g. `https://ws-uv.canfar.net/skaha`. */
  skahaApiUrl: string;
};

export function getPublicRuntimeConfigFromEnv(): PublicRuntimeConfig {
  return {
    basePath: getProcessEnv('NEXT_PUBLIC_BASE_PATH') || '',
    useCanfar:
      getProcessEnv('NEXT_USE_CANFAR') === 'true' ||
      getProcessEnv('NEXT_PUBLIC_USE_CANFAR') === 'true',
    experimental: getProcessEnv('NEXT_PUBLIC_EXPERIMENTAL') === 'true',
    apiTimeout: parseInt(getProcessEnv('NEXT_PUBLIC_API_TIMEOUT') || '30000', 10),
    devtools: getProcessEnv('NEXT_PUBLIC_ENABLE_QUERY_DEVTOOLS') === 'true',
    serviceUrls: {
      storageManagement:
        getProcessEnv('NEXT_PUBLIC_SERVICE_STORAGE_MANAGEMENT_URL') || STORAGE_MANAGEMENT_URL,
      groupManagement:
        getProcessEnv('NEXT_PUBLIC_SERVICE_GROUP_MANAGEMENT_URL') || GROUP_MANAGEMENT_URL,
      dataPublication:
        getProcessEnv('NEXT_PUBLIC_SERVICE_DATA_PUBLICATION_URL') || DATA_PUBLICATION_URL,
      sciencePortal:
        getProcessEnv('NEXT_PUBLIC_SERVICE_SCIENCE_PORTAL_URL') || SCIENCE_PORTAL_URL,
      cadcSearch: getProcessEnv('NEXT_PUBLIC_SERVICE_CADC_SEARCH_URL') || CADC_SEARCH_URL,
      openstackCloud:
        getProcessEnv('NEXT_PUBLIC_SERVICE_OPENSTACK_CLOUD_URL') || OPENSTACK_CLOUD_URL,
    },
    certificateUrl: getProcessEnv('NEXT_PUBLIC_CERTIFICATE_URL') || CERTIFICATE_BASE_URL,
    skahaApiUrl: getSkahaBaseUrl(),
  };
}
