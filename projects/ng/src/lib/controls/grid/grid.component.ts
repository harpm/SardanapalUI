import { NgTemplateOutlet } from '@angular/common';
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  EventEmitter,
  inject,
  Input,
  Output,
  signal,
  type OnChanges,
  type SimpleChanges,
  type TemplateRef,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import {
  DEFAULT_PAGE_SIZE,
  StatusCode,
  type FilterGroup,
  type GridResult,
  type IResponse,
  type SelectOption,
} from '@harpm/sardanapal-client';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzTableModule, type NzTableSortOrder } from 'ng-zorro-antd/table';
import { catchError, finalize, map, of, Subject, switchMap, tap, type Observable } from 'rxjs';
import type { SardanapalGridColumn, SardanapalGridLabels } from '../../models/models';
import { SardanapalGridSize } from '../../types/types';
import type { SardanapalGridSource } from '../sources';
import { SardanapalSelectComponent } from '../select/select.component';

/** One button of the grid pager: a page number or an ellipsis that jumps five pages. */
interface GridPagerItem {
  page: number;
  jump: boolean;
  current: boolean;
}

/**
 * A page of rows from a CRUD or panel client, with paging and sorting done by
 * the host through `$getAll`. `nz-table` is behind this API, so it can be
 * replaced without renaming the component.
 *
 * It loads when it is created and goes back to the first page when `client`,
 * `searchFields`, `pageSize` or `filter` changes, so pass a new `searchFields`
 * or `filter` object to search again. `reload()` fetches the current page
 * again. `pageIndex` is zero-based on the wire; the pager shows it one-based.
 *
 * The grid draws its own pager, so its strings do not depend on the ng-zorro
 * locale: page buttons around the current page, an ellipsis that jumps five
 * pages where a gap is too wide, and an `s-select` size chooser, all with
 * English defaults that the `labels` input replaces.
 *
 * A failed request is reported on the shared error channel and leaves the grid
 * empty. A failure envelope in a 2xx body shows its `userMessage`.
 */
@Component({
  selector: 's-grid',
  imports: [FormsModule, NgTemplateOutlet, NzButtonModule, NzTableModule, SardanapalSelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    ':host { display: block; }',
    '.s-grid-pager { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 16px; }',
    '.s-grid-pages { display: flex; align-items: center; gap: 4px; margin: 0; padding: 0; list-style: none; }',
    '.s-grid-size { width: 110px; margin-inline-start: auto; }',
  ],
  templateUrl: './grid.component.html',
})
export class SardanapalGridComponent<TItem extends object = Record<string, unknown>> implements OnChanges {
  private static readonly defaultLabels: Required<SardanapalGridLabels> = {
    perPage: '/ page',
    previousPage: 'Previous page',
    nextPage: 'Next page',
  };

  /** A CRUD or panel client. */
  @Input({ required: true }) client!: SardanapalGridSource<TItem>;
  @Input({ required: true }) columns!: ReadonlyArray<SardanapalGridColumn<TItem>>;
  /** Optional last column. The template's implicit value is the current row. */
  @Input() rowActions: TemplateRef<{ $implicit: TItem }> | null = null;
  @Input() rowActionsTitle = 'Actions';
  /** The search VM sent as `fields`. Pass a new object to search again. */
  @Input() searchFields: unknown = null;
  @Input() pageSize = DEFAULT_PAGE_SIZE;
  @Input() pageSizeOptions: number[] = [10, 25, 50, 100];
  @Input({ transform: booleanAttribute }) showSizeChanger = true;
  @Input() size = SardanapalGridSize.Default;
  /** Shown in the grid body when the page has no rows. Replaces ng-zorro's Chinese default. */
  @Input() emptyText = 'No data';
  /** Replaces any English string the pager shows. */
  @Input() labels: SardanapalGridLabels = {};
  /** Property that identifies a row, used to track rows between pages. */
  @Input() rowKey = 'id';
  /** Property to sort by at first. */
  @Input() sortId: string | undefined = undefined;
  @Input() sortAscending = true;
  /**
   * Advance filter sent as `filter`, usually the `[(filter)]` of an
   * `s-advance-filter`. Pass a new object to filter again.
   */
  @Input() filter: FilterGroup | null = null;

  /** Emits the server result each time a page loads. */
  @Output() readonly loaded = new EventEmitter<GridResult<TItem>>();

  protected readonly rows = signal<TItem[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  /** Zero-based. */
  protected readonly pageIndex = signal(0);
  /** What the user chose in the pager and on the headers. Reset when the matching input changes. */
  protected readonly currentPageSize = signal(DEFAULT_PAGE_SIZE);
  protected readonly currentSortId = signal<string | undefined>(undefined);
  protected readonly currentSortAscending = signal(true);

  /** Page count of the last result; at least one, so a `pageSize` of 0 cannot divide by zero. */
  protected readonly totalPages = computed(() => {
    const size = this.currentPageSize();
    return size > 0 ? Math.max(1, Math.ceil(this.total() / size)) : 1;
  });

  /**
   * The pager buttons: a window around the current page that widens to five
   * pages where it meets an edge, with an ellipsis for every wider gap. The
   * ellipsis jumps five pages toward the far side.
   */
  protected readonly pagerItems = computed<GridPagerItem[]>(() => {
    const total = this.totalPages();
    const current = Math.min(this.pageIndex() + 1, total);
    let start: number;
    let end: number;
    if (total <= 7) {
      start = 1;
      end = total;
    } else if (current <= 5) {
      start = 1;
      end = 5;
    } else if (current >= total - 4) {
      start = total - 4;
      end = total;
    } else {
      start = current - 1;
      end = current + 1;
    }
    const items: GridPagerItem[] = [];
    if (start > 1) {
      items.push({ page: 1, jump: false, current: false });
      items.push({ page: Math.max(1, current - 5), jump: true, current: false });
    }
    for (let page = start; page <= end; page++) {
      items.push({ page, jump: false, current: page === current });
    }
    if (end < total) {
      items.push({ page: Math.min(total, current + 5), jump: true, current: false });
      items.push({ page: total, jump: false, current: false });
    }
    return items;
  });

  private readonly message = inject(NzMessageService);
  private readonly load$ = new Subject<void>();

  constructor() {
    this.load$
      .pipe(
        switchMap(() => this.fetch()),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if ('pageSize' in changes) {
      this.currentPageSize.set(this.pageSize);
    }
    if ('sortId' in changes) {
      this.currentSortId.set(this.sortId);
    }
    if ('sortAscending' in changes) {
      this.currentSortAscending.set(this.sortAscending);
    }
    if ('client' in changes || 'searchFields' in changes || 'pageSize' in changes || 'filter' in changes) {
      this.pageIndex.set(0);
      this.load$.next();
    }
  }

  /** Fetches the current page again. */
  reload(): void {
    this.load$.next();
  }

  protected onPageIndex(oneBased: number): void {
    const index = oneBased - 1;
    if (index !== this.pageIndex()) {
      this.pageIndex.set(index);
      this.load$.next();
    }
  }

  protected onPageSize(size: number): void {
    if (size !== this.currentPageSize()) {
      this.currentPageSize.set(size);
      this.pageIndex.set(0);
      this.load$.next();
    }
  }

  /** The options of the pager's size select, labeled with the `perPage` string. */
  protected sizeOptions(): Array<SelectOption<number>> {
    return this.pageSizeOptions.map((size) => ({ key: size, value: `${size} ${this.labelOf('perPage')}` }));
  }

  protected labelOf(label: keyof SardanapalGridLabels): string {
    return this.labels[label] ?? SardanapalGridComponent.defaultLabels[label];
  }

  /**
   * `nz-table` also reports `null` for the columns that lost the sort when another
   * column is sorted, so a `null` is only a real clear for the column that is sorted.
   */
  protected onSort(column: SardanapalGridColumn<TItem>, order: string | null): void {
    if (order === null) {
      if (this.currentSortId() !== column.field) {
        return;
      }
      this.currentSortId.set(undefined);
      this.currentSortAscending.set(true);
    } else {
      const ascending = order !== 'descend';
      if (this.currentSortId() === column.field && this.currentSortAscending() === ascending) {
        return;
      }
      this.currentSortId.set(column.field);
      this.currentSortAscending.set(ascending);
    }
    this.pageIndex.set(0);
    this.load$.next();
  }

  protected sortOrderOf(column: SardanapalGridColumn<TItem>): NzTableSortOrder {
    if (column.sortable !== true || this.currentSortId() !== column.field) {
      return null;
    }
    return this.currentSortAscending() ? 'ascend' : 'descend';
  }

  protected keyOf(row: TItem, index: number): unknown {
    return SardanapalGridComponent.valueAt(row, this.rowKey) ?? index;
  }

  protected cellText(row: TItem, column: SardanapalGridColumn<TItem>): string {
    const value = SardanapalGridComponent.valueAt(row, column.field);
    if (column.format) {
      return column.format(value, row);
    }
    if (value === null || value === undefined) {
      return '';
    }
    return value instanceof Date ? value.toLocaleString() : String(value);
  }

  /** Requests the current page. Failed requests are already reported on the shared error channel. */
  private fetch(): Observable<void> {
    this.loading.set(true);
    return this.client
      .$getAll({
        fields: this.searchFields,
        sortId: this.currentSortId(),
        sortAscending: this.currentSortAscending(),
        pageIndex: this.pageIndex(),
        pageSize: this.currentPageSize(),
        filter: this.filter,
      })
      .pipe(
        tap((result) => this.apply(result)),
        map(() => undefined),
        catchError(() => {
          this.rows.set([]);
          this.total.set(0);
          return of(undefined);
        }),
        finalize(() => this.loading.set(false)),
      );
  }

  private apply(result: IResponse<GridResult<TItem>>): void {
    if (result.statusCode !== StatusCode.Succeeded || !result.data) {
      this.rows.set([]);
      this.total.set(0);
      if (result.userMessage?.trim()) {
        this.message.error(result.userMessage);
      }
      return;
    }
    this.rows.set(result.data.list);
    this.total.set(result.data.searchModel.totalCount);
    this.loaded.emit(result.data);
  }

  private static valueAt(row: object, path: string): unknown {
    let current: unknown = row;
    for (const part of path.split('.')) {
      if (current === null || current === undefined) {
        return undefined;
      }
      current = (current as Record<string, unknown>)[part];
    }
    return current;
  }
}
