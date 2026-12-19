import {
  inject,
  makeEnvironmentProviders,
  provideEnvironmentInitializer,
  type EnvironmentProviders,
} from '@angular/core';
import {
  BrowserStorageAdapter,
  MemoryStorage,
  SardanapalDirectionService,
  SardanapalHttpClient,
  type KeyValueStorage,
} from '@harpm/sardanapal-client';
import { SardanapalAuthService } from '@harpm/sardanapal-identity-client';
import { en_US, NZ_I18N } from 'ng-zorro-antd/i18n';
import { provideNzNativeDateAdapter } from 'ng-zorro-antd/core/time';
import { SardanapalNgBackHandler } from './services/back-handler';
import { SardanapalNgDirectionBridge } from './direction-bridge';
import { SardanapalNgErrorToasts } from './error-toasts';
import { SardanapalNgNotFoundInterceptor } from './not-found-interceptor';
import type { SardanapalNgOptions } from './options';
import {
  SARDANAPAL_AUTH_SERVICE,
  SARDANAPAL_DIRECTION_SERVICE,
  SARDANAPAL_HTTP_CLIENT,
  SARDANAPAL_NG_OPTIONS,
} from './tokens';

/**
 * Entry point for an Angular host. Registers the shared HTTP client, the auth
 * service and the direction service under their tokens, and starts the back
 * handler, the direction bridge and, unless turned off, the error toasts and
 * the not-found interceptor. It also starts ng-zorro on its `en_US` locale, so
 * ng-zorro strings are English by default; `SardanapalNgLocaleService.setCulture`
 * switches the locale at runtime.
 *
 * ```ts
 * export const appConfig: ApplicationConfig = {
 *   providers: [SardanapalNg.providers({ apiBaseUrl: 'https://host/api' })],
 * };
 * ```
 */
export class SardanapalNg {
  private constructor() {}

  static providers(options: SardanapalNgOptions): EnvironmentProviders {
    if (!options?.apiBaseUrl?.trim()) {
      throw new Error('apiBaseUrl is required.');
    }

    return makeEnvironmentProviders([
      { provide: SARDANAPAL_NG_OPTIONS, useValue: options },
      { provide: SARDANAPAL_HTTP_CLIENT, useFactory: SardanapalNg.createHttpClient },
      { provide: SARDANAPAL_AUTH_SERVICE, useFactory: SardanapalNg.createAuthService },
      { provide: SARDANAPAL_DIRECTION_SERVICE, useFactory: SardanapalNg.createDirectionService },
      { provide: NZ_I18N, useValue: en_US },
      provideNzNativeDateAdapter(),
      provideEnvironmentInitializer(() => SardanapalNg.start()),
    ]);
  }

  private static createHttpClient(): SardanapalHttpClient {
    const options = inject(SARDANAPAL_NG_OPTIONS);
    return new SardanapalHttpClient({ ...options.http, apiBaseUrl: options.apiBaseUrl });
  }

  private static createAuthService(): SardanapalAuthService {
    const options = inject(SARDANAPAL_NG_OPTIONS);
    const auth = options.auth ?? {};
    const defaults = auth.tokenStorage
      ? {}
      : {
          tokenStorage: SardanapalNg.browserStorage('session'),
          persistentTokenStorage: SardanapalNg.browserStorage('local'),
        };
    // The auth service registers its interceptor on the shared client, so every call carries AUTH.
    return new SardanapalAuthService({
      ...defaults,
      ...auth,
      client: inject(SARDANAPAL_HTTP_CLIENT),
    });
  }

  /** Session or local browser storage, or memory when that API is missing. */
  private static browserStorage(kind: 'session' | 'local'): KeyValueStorage {
    try {
      const storage = kind === 'local' ? globalThis.localStorage : globalThis.sessionStorage;
      if (storage) {
        return new BrowserStorageAdapter(storage);
      }
    } catch {
      // Private mode and non-browser hosts have no Web Storage.
    }
    return new MemoryStorage();
  }

  private static createDirectionService(): SardanapalDirectionService {
    return new SardanapalDirectionService(inject(SARDANAPAL_NG_OPTIONS).direction);
  }

  /** Creates the services that must listen from the start. */
  private static start(): void {
    inject(SardanapalNgBackHandler);
    inject(SardanapalNgDirectionBridge);
    if (inject(SARDANAPAL_NG_OPTIONS).errorToasts !== false) {
      inject(SardanapalNgErrorToasts);
    }
    if (inject(SARDANAPAL_NG_OPTIONS).notFound?.redirect !== false) {
      inject(SardanapalNgNotFoundInterceptor);
    }
  }
}
