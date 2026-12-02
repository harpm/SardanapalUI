import type { Observable } from 'rxjs';
import {
  SardanapalCrudClient,
  defaultCrudEndpoints,
  type CrudEndpointMap,
  type SardanapalCrudClientOptions,
} from '../crud/sardanapal-crud-client';
import { ClientOperation } from '../errors/sardanapal-http-error';
import { GridSearchModelFactory, type EntityKey, type GridResult, type GridSearchModel, type SelectOption } from '../grid/grid';
import type { IResponse } from '../response/response';

/**
 * CRUD templates plus the three panel methods. `getDictionary` and `getExcel`
 * are `POST`, `resolveTitle` is `GET`.
 * Same `{resource}` and `{id}` placeholders as `CrudEndpointMap`.
 */
export interface PanelEndpointMap extends CrudEndpointMap {
  getDictionary: string;
  getExcel: string;
  resolveTitle: string;
}

export const defaultPanelEndpoints: PanelEndpointMap = {
  ...defaultCrudEndpoints,
  getDictionary: '{resource}/dictionary',
  getExcel: '{resource}/excel', // not get-excel; override with endpoints.getExcel
  resolveTitle: '{resource}/resolve-title/{id}',
};

export type SardanapalPanelClientOptions = SardanapalCrudClientOptions<PanelEndpointMap>;

export enum ExcelResponseType {
  ArrayBuffer = 'arraybuffer',
  Blob = 'blob',
}

export interface GetExcelOptions {
  /**
   * How axios reads the file. `ExcelResponseType.ArrayBuffer` (default) works in every runtime.
   * `ExcelResponseType.Blob` is browser-only and returns a `Blob`.
   */
  responseType?: ExcelResponseType;
}

/**
 * Calls the host that exposes a Core `PanelServiceBase`: everything in
 * `SardanapalCrudClient`, plus `$getDictionary`, `$resolveTitle` and `$getExcel`.
 */
export class SardanapalPanelClient<
  TKey extends EntityKey = number,
  TSearch = unknown,
  TVM = unknown,
  TNew = unknown,
  TEditable = unknown,
  TItem = TVM,
> extends SardanapalCrudClient<TKey, TSearch, TVM, TNew, TEditable, TItem> {
  protected declare readonly endpoints: PanelEndpointMap;

  constructor(options: SardanapalPanelClientOptions) {
    super(options, defaultPanelEndpoints);
  }

  /** Key/value pairs for selects, as a grid. A missing model sends the defaults. */
  $getDictionary(
    model?: Partial<GridSearchModel<TKey, TSearch>> | null,
  ): Observable<IResponse<GridResult<SelectOption<TKey>, TKey>>> {
    return this.$send<GridResult<SelectOption<TKey>, TKey>>(
      ClientOperation.GetDictionary,
      this.buildPath(this.endpoints.getDictionary),
      { method: 'POST', data: GridSearchModelFactory.create(model) },
    );
  }

  /**
   * The title of one entity, the value of the property the host marks with
   * `[EntityOptions(Title = ...)]`. Meant for keys the dictionary never loaded,
   * such as the saved value of an edit form. The body is returned as received,
   * so check `isSuccess` yourself; a `NotExists` id comes back as a failure
   * envelope, not an error.
   */
  $resolveTitle(id: TKey): Observable<IResponse<string>> {
    return this.$send<string>(
      ClientOperation.ResolveTitle,
      this.buildPath(this.endpoints.resolveTitle, id),
      { method: 'GET' },
    );
  }

  /**
   * Downloads the search result as a file. The response is the file bytes, not
   * the JSON envelope. The request always uses `pageSize: 0` (all rows). A failed
   * call rejects with `SardanapalHttpError`. Its `body` is what axios returns for
   * the requested `responseType`, so an `ArrayBuffer` or `Blob`, not parsed JSON.
   */
  $getExcel(
    model?: Partial<GridSearchModel<TKey, TSearch>> | null,
    options?: GetExcelOptions,
  ): Observable<ArrayBuffer | Blob> {
    const data = { ...GridSearchModelFactory.create(model), pageSize: 0 };
    return this.$call<ArrayBuffer | Blob>(
      ClientOperation.GetExcel,
      this.buildPath(this.endpoints.getExcel),
      { method: 'POST', data, responseType: options?.responseType ?? ExcelResponseType.ArrayBuffer },
    );
  }
}
