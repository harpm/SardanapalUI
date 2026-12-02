import { Subject, type Observable } from 'rxjs';

/** Names of the CRUD and panel client methods, without the `$` prefix. */
export enum ClientOperation {
  Get = 'get',
  GetAll = 'getAll',
  Add = 'add',
  GetEditable = 'getEditable',
  Edit = 'edit',
  Delete = 'delete',
  GetDictionary = 'getDictionary',
  GetExcel = 'getExcel',
  ResolveTitle = 'resolveTitle',
}

/**
 * The `operation` of an error context: a `ClientOperation` of this package, or
 * the member of an operation enum of a companion package, such as
 * identity-client's `IdentityOperation`. The `string` intersection keeps the
 * union open, so those packages can define their own operations without this
 * package depending on them.
 */
export type SardanapalOperation = ClientOperation | (string & {});

/**
 * Where a request came from. A client that names its calls sets it on every
 * request: the CRUD and panel clients here, the account and OTP clients in
 * identity-client.
 */
export interface SardanapalErrorContext {
  resource: string;
  operation: SardanapalOperation;
}

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Copied onto the `SardanapalHttpError` of a failed request. */
    errorContext?: SardanapalErrorContext;
  }
}

/**
 * The one error type for a failed request: a transport failure (`status` 0) or a
 * non-2xx response. `resource` and `operation` are set when the request came
 * from a client that names its calls, so a subscriber can tell them apart.
 */
export class SardanapalHttpError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly mustChangePassword: boolean;
  resource?: string;
  operation?: SardanapalOperation;

  constructor(message: string, status: number, body: unknown, mustChangePassword = false) {
    super(message);
    this.name = 'SardanapalHttpError';
    this.status = status;
    this.body = body;
    this.mustChangePassword = mustChangePassword;
  }
}

/**
 * Publishes `SardanapalHttpError`s. A `SardanapalHttpClient` owns one, and several
 * clients can share one to get a single stream. Reporting the same error instance
 * again does nothing, so an error is never published twice.
 */
export class SardanapalErrorChannel {
  readonly error$: Observable<SardanapalHttpError>;

  private readonly subject$ = new Subject<SardanapalHttpError>();
  private readonly reported = new WeakSet<SardanapalHttpError>();

  constructor() {
    this.error$ = this.subject$.asObservable();
  }

  /** Publishes the error once and returns the same instance. */
  report(error: SardanapalHttpError): SardanapalHttpError {
    if (!this.reported.has(error)) {
      this.reported.add(error);
      this.subject$.next(error);
    }
    return error;
  }
}
