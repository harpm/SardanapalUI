import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  Input,
  signal,
  type OnChanges,
  type SimpleChanges,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import {
  DEFAULT_PAGE_SIZE,
  StatusCode,
  type EntityKey,
  type SelectOption,
} from '@harpm/sardanapal-client';
import { NzSelectModule } from 'ng-zorro-antd/select';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  finalize,
  map,
  merge,
  of,
  Subject,
  switchMap,
  tap,
  type Observable,
} from 'rxjs';
import { SardanapalControlBase } from '../../control-base';
import { SardanapalControlSize } from '../../types/types';
import type { SardanapalDictionarySource } from '../sources';

/**
 * Pick one key, or several with `multiple`. The options come from one of two places:
 *
 * - `options`: a static list of `{ key, value }`, where `value` is the label.
 * - `dictionary`: a panel client. The control calls `$getDictionary` when it is
 *   created and whenever `dictionary` or `dictionaryFields` changes.
 *
 * With a `dictionary`, it loads the first page and sends what the user types to
 * the host as `dynamicField`, after a short pause. Scrolling to the bottom of the
 * list loads the next page and appends it, until the host's `totalCount` is
 * reached (or, without one, a page comes back short). `dictionaryFields` is the
 * search VM and is sent as `fields`. A selected key that is not in the loaded
 * rows shows no label. Without a `dictionary`, the user filters the static
 * `options` in the browser.
 *
 * The value is the key, an array of keys with `multiple`, or `null` when cleared.
 */
@Component({
  selector: 's-select',
  imports: [FormsModule, NzSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host { display: block; }', 'nz-select { width: 100%; }'],
  templateUrl: './select.component.html',
})
export class SardanapalSelectComponent<TKey extends EntityKey = EntityKey>
  extends SardanapalControlBase<TKey | TKey[]>
  implements OnChanges
{
  private static readonly SEARCH_DEBOUNCE_MS = 300;

  /** Static options. Ignored while `dictionary` is set. */
  @Input() options: ReadonlyArray<SelectOption<TKey>> = [];
  /** A panel client to load the options from. */
  @Input() dictionary: SardanapalDictionarySource | null = null;
  /** The search VM sent as `fields` with every `$getDictionary` call. */
  @Input() dictionaryFields: Record<string, unknown> | null = null;
  /** Rows per `$getDictionary` call. */
  @Input() dictionaryPageSize = DEFAULT_PAGE_SIZE;
  @Input({ transform: booleanAttribute }) multiple = false;
  @Input() placeholder = '';
  @Input({ transform: booleanAttribute }) allowClear = true;
  @Input() size = SardanapalControlSize.Default;

  protected readonly loading = signal(false);
  private readonly loaded = signal<ReadonlyArray<SelectOption<TKey>>>([]);
  private readonly currentDictionary = signal<SardanapalDictionarySource | null>(null);
  private readonly currentOptions = signal<ReadonlyArray<SelectOption<TKey>>>([]);
  private readonly search$ = new Subject<string>();
  private readonly reload$ = new Subject<void>();
  private readonly more$ = new Subject<void>();
  /** True while the host has rows after the ones loaded. */
  private readonly hasMore = signal(false);
  /** Text and page of the last successful dictionary load; the next page continues from them. */
  private loadedText = '';
  private loadedPage = 0;

  protected readonly items = computed(() =>
    this.currentDictionary() ? this.loaded() : this.currentOptions(),
  );
  protected readonly serverSearch = computed(() => !!this.currentDictionary());

  constructor() {
    super();

    merge(
      this.reload$.pipe(map(() => ({ text: '', pageIndex: 0 }))),
      this.search$.pipe(
        debounceTime(SardanapalSelectComponent.SEARCH_DEBOUNCE_MS),
        distinctUntilChanged(),
        map((text) => ({ text, pageIndex: 0 })),
      ),
      this.more$.pipe(map(() => ({ text: this.loadedText, pageIndex: this.loadedPage + 1 }))),
    )
      .pipe(
        switchMap((request) => this.load(request.text, request.pageIndex)),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if ('options' in changes) {
      this.currentOptions.set(this.options);
    }
    if ('dictionary' in changes) {
      this.currentDictionary.set(this.dictionary);
    }
    if ('dictionary' in changes || 'dictionaryFields' in changes) {
      this.reload$.next();
    }
  }

  protected label(option: SelectOption<TKey>): string {
    return String(option.value);
  }

  protected onSearch(text: string): void {
    if (this.serverSearch()) {
      this.search$.next(text.trim());
    }
  }

  /** Loads the next dictionary page when the list is scrolled to its end. */
  protected onScrollToBottom(): void {
    if (this.serverSearch() && this.hasMore() && !this.loading()) {
      this.more$.next();
    }
  }

  /**
   * Loads one page for the typed text. Page 0 replaces the rows; a later page is
   * appended. A failed first page empties the list; a failed later page keeps the
   * rows, so the next scroll tries again. Failed requests are reported on the
   * shared error channel.
   */
  private load(text: string, pageIndex: number): Observable<void> {
    const dictionary = this.dictionary;
    if (!dictionary) {
      this.loaded.set([]);
      this.hasMore.set(false);
      return of(undefined);
    }

    this.loading.set(true);
    return dictionary.$getDictionary(this.modelFor(text, pageIndex)).pipe(
      tap((result) => {
        if (result.statusCode !== StatusCode.Succeeded) {
          this.failPage(pageIndex);
          return;
        }
        const page = (result.data?.list ?? []) as ReadonlyArray<SelectOption<TKey>>;
        const rows = pageIndex === 0 ? page : this.append(this.loaded(), page);
        this.loaded.set(rows);
        this.loadedText = text;
        this.loadedPage = pageIndex;
        this.hasMore.set(this.morePages(page.length, rows.length, result.data?.searchModel?.totalCount));
      }),
      map(() => undefined),
      catchError(() => {
        this.failPage(pageIndex);
        return of(undefined);
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  private failPage(pageIndex: number): void {
    if (pageIndex === 0) {
      this.loaded.set([]);
      this.hasMore.set(false);
    }
  }

  /** Adds a page to the rows, skipping keys already loaded (rows can shift between pages). */
  private append(
    rows: ReadonlyArray<SelectOption<TKey>>,
    page: ReadonlyArray<SelectOption<TKey>>,
  ): ReadonlyArray<SelectOption<TKey>> {
    const keys = new Set(rows.map((row) => row.key));
    return [...rows, ...page.filter((option) => !keys.has(option.key))];
  }

  /** `pageSize` 0 is unpaged. Without a `totalCount` from the host, a full page means there may be more. */
  private morePages(pageLength: number, loadedLength: number, totalCount: number | undefined): boolean {
    if (this.dictionaryPageSize <= 0) {
      return false;
    }
    if (totalCount && totalCount > 0) {
      return loadedLength < totalCount;
    }
    return pageLength >= this.dictionaryPageSize;
  }

  private modelFor(
    text: string,
    pageIndex: number,
  ): {
    fields: Record<string, unknown> | null;
    dynamicField: string;
    pageIndex: number;
    pageSize: number;
  } {
    return {
      fields: this.dictionaryFields,
      dynamicField: text,
      pageIndex,
      pageSize: this.dictionaryPageSize,
    };
  }
}
