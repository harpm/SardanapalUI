import { Component, signal, ViewChild } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import type { FilterGroup, GridResult } from '@harpm/sardanapal-client';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzSelectComponent } from 'ng-zorro-antd/select';
import { NzTableComponent, NzThAddOnComponent } from 'ng-zorro-antd/table';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SardanapalGridComponent,
  SardanapalSelectComponent,
  type SardanapalGridColumn,
  type SardanapalGridLabels,
  type SardanapalGridSource,
} from '../../../public-api';
import { ControlTestKit } from '../test-kit';

interface Person {
  id: number;
  name: string;
  address: { city: string } | null;
  born: Date | null;
}

@Component({
  imports: [SardanapalGridComponent],
  template: `
    <ng-template #actions let-person>
      <button (click)="selected.set(person)">{{ person.name }}</button>
    </ng-template>
    <s-grid
      [client]="client()"
      [columns]="columns"
      [searchFields]="fields()"
      [pageSize]="pageSize()"
      [filter]="filter()"
      [labels]="labels()"
      [emptyText]="emptyText()"
      [rowActions]="showActions() ? actions : null"
      rowActionsTitle="Manage"
      (loaded)="loaded.push($event)"
    />
  `,
})
class GridHostComponent {
  readonly client = signal<SardanapalGridSource<Person>>(GridTestKit.client(GridTestKit.people));
  readonly fields = signal<unknown>(null);
  readonly pageSize = signal(25);
  readonly filter = signal<FilterGroup | null>(null);
  readonly emptyText = signal('No data');
  readonly showActions = signal(false);
  readonly selected = signal<Person | null>(null);
  readonly labels = signal<SardanapalGridLabels>({});
  @ViewChild(SardanapalGridComponent) grid!: SardanapalGridComponent<Person>;
  readonly loaded: GridResult<Person>[] = [];
  readonly columns: SardanapalGridColumn<Person>[] = [
    { field: 'name', title: 'Name', sortable: true, width: '200px' },
    { field: 'address.city', title: 'City' },
    { field: 'born', title: 'Born', format: (value) => (value ? 'known' : 'unknown') },
  ];
}

class GridTestKit {
  static readonly people: Person[] = [
    { id: 1, name: 'Ali', address: { city: 'Tehran' }, born: new Date(2000, 0, 1) },
    { id: 2, name: 'Sara', address: null, born: null },
  ];

  static client(list: Person[], total = list.length) {
    return { $getAll: vi.fn(() => of(ControlTestKit.page(list, total))) } as SardanapalGridSource<Person> & {
      $getAll: ReturnType<typeof vi.fn>;
    };
  }

  static async render(client?: SardanapalGridSource<Person>): Promise<ComponentFixture<GridHostComponent>> {
    const fixture = TestBed.createComponent(GridHostComponent);
    if (client) {
      fixture.componentInstance.client.set(client);
    }
    await GridTestKit.settle(fixture);
    return fixture;
  }

  static async settle(fixture: ComponentFixture<unknown>): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  static cells(fixture: ComponentFixture<unknown>): string[][] {
    return Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr:not(.ant-table-placeholder)'),
    ).map((row) => Array.from(row.querySelectorAll('td')).map((cell) => cell.textContent?.trim() ?? ''));
  }

  static table(fixture: ComponentFixture<unknown>) {
    return fixture.debugElement.query(By.directive(NzTableComponent));
  }

  /** The text of each pager item in order: page numbers and the ellipses. */
  static pageItems(fixture: ComponentFixture<unknown>): string[] {
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.s-grid-pages > li')).map(
      (item) => item.textContent?.trim() ?? '',
    );
  }

  static pagerButton(fixture: ComponentFixture<unknown>, selector: string): HTMLButtonElement {
    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(selector);
    if (!button) {
      throw new Error(`no "${selector}" button in the pager`);
    }
    return button;
  }

  static async clickPage(fixture: ComponentFixture<unknown>, page: number): Promise<void> {
    const button = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.s-grid-page:not(.s-grid-jump)'),
    ).find((element) => element.textContent?.trim() === String(page));
    if (!button) {
      throw new Error(`no page ${page} in the pager`);
    }
    button.click();
    await GridTestKit.settle(fixture);
  }

  /** The ellipses: the leftmost jumps back, the rightmost jumps forward. */
  static async clickJump(fixture: ComponentFixture<unknown>, which: 'before' | 'after'): Promise<void> {
    const jumps = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.s-grid-jump');
    const button = jumps[which === 'before' ? 0 : jumps.length - 1];
    if (!button) {
      throw new Error(`no "${which}" jump in the pager`);
    }
    button.click();
    await GridTestKit.settle(fixture);
  }

  /** Chooses a page size in the grid's size select. */
  static async changePageSize(fixture: ComponentFixture<unknown>, size: number): Promise<void> {
    fixture.debugElement.query(By.directive(NzSelectComponent)).triggerEventHandler('ngModelChange', size);
    await GridTestKit.settle(fixture);
  }

  static header(fixture: ComponentFixture<unknown>, index: number) {
    return fixture.debugElement.queryAll(By.directive(NzThAddOnComponent))[index];
  }

  static calls(client: { $getAll: ReturnType<typeof vi.fn> }): Record<string, unknown>[] {
    return client.$getAll.mock.calls.map((call) => call[0] as Record<string, unknown>);
  }
}

describe('s-grid', () => {
  beforeEach(() => ControlTestKit.installBrowserStubs());

  it('appends an optional action column with each row as the template context', async () => {
    const fixture = await GridTestKit.render();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelectorAll('thead th')).toHaveLength(3);

    fixture.componentInstance.showActions.set(true);
    await GridTestKit.settle(fixture);

    expect(host.querySelector('thead th:last-child')?.textContent?.trim()).toBe('Manage');
    const buttons = host.querySelectorAll<HTMLButtonElement>('tbody td:last-child button');
    expect(Array.from(buttons, (button) => button.textContent?.trim())).toEqual(['Ali', 'Sara']);
    buttons[1].click();
    expect(fixture.componentInstance.selected()).toBe(GridTestKit.people[1]);
  });

  it('loads the first page when created', async () => {
    const client = GridTestKit.client(GridTestKit.people);
    const fixture = await GridTestKit.render(client);

    expect(GridTestKit.calls(client)).toEqual([
      { fields: null, sortId: undefined, sortAscending: true, pageIndex: 0, pageSize: 25, filter: null },
    ]);
    expect(fixture.componentInstance.loaded).toHaveLength(1);
  });

  it('shows rows by column, with dotted paths, empty values and formatters', async () => {
    const fixture = await GridTestKit.render();

    expect(GridTestKit.cells(fixture)).toEqual([
      ['Ali', 'Tehran', 'known'],
      ['Sara', '', 'unknown'],
    ]);
  });

  it('shows the column titles', async () => {
    const fixture = await GridTestKit.render();

    const titles = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('thead th')).map((th) =>
      th.textContent?.trim(),
    );
    expect(titles).toEqual(['Name', 'City', 'Born']);
  });

  it('asks for the next page, zero-based, and keeps the total', async () => {
    const client = GridTestKit.client(GridTestKit.people, 80);
    const fixture = await GridTestKit.render(client);
    expect(GridTestKit.pageItems(fixture)).toEqual(['1', '2', '3', '4']);

    await GridTestKit.clickPage(fixture, 3);

    expect(GridTestKit.calls(client).at(-1)).toMatchObject({ pageIndex: 2, pageSize: 25 });
  });

  it('does not reload for the page it is already on', async () => {
    const client = GridTestKit.client(GridTestKit.people);
    const fixture = await GridTestKit.render(client);

    await GridTestKit.clickPage(fixture, 1);

    expect(client.$getAll).toHaveBeenCalledTimes(1);
  });

  it('goes back to the first page when the page size changes', async () => {
    const client = GridTestKit.client(GridTestKit.people, 200);
    const fixture = await GridTestKit.render(client);
    await GridTestKit.clickPage(fixture, 3);

    await GridTestKit.changePageSize(fixture, 50);

    expect(GridTestKit.calls(client).at(-1)).toMatchObject({ pageIndex: 0, pageSize: 50 });
  });

  it('sorts by a column, then flips the direction, from the first page', async () => {
    const client = GridTestKit.client(GridTestKit.people, 80);
    const fixture = await GridTestKit.render(client);
    await GridTestKit.clickPage(fixture, 2);

    GridTestKit.header(fixture, 0).triggerEventHandler('nzSortOrderChange', 'ascend');
    expect(GridTestKit.calls(client).at(-1)).toMatchObject({ sortId: 'name', sortAscending: true, pageIndex: 0 });

    GridTestKit.header(fixture, 0).triggerEventHandler('nzSortOrderChange', 'descend');
    expect(GridTestKit.calls(client).at(-1)).toMatchObject({ sortId: 'name', sortAscending: false });
    expect(client.$getAll).toHaveBeenCalledTimes(4);
  });

  it('clears the sort when the sorted column is cleared, and ignores other columns that report null', async () => {
    const client = GridTestKit.client(GridTestKit.people);
    const fixture = await GridTestKit.render(client);
    const header = GridTestKit.header(fixture, 0);

    header.triggerEventHandler('nzSortOrderChange', null);
    expect(client.$getAll).toHaveBeenCalledTimes(1);

    header.triggerEventHandler('nzSortOrderChange', 'ascend');
    header.triggerEventHandler('nzSortOrderChange', null);

    expect(GridTestKit.calls(client).at(-1)).toMatchObject({ sortId: undefined, sortAscending: true });
  });

  it('searches from the first page when the search fields change', async () => {
    const client = GridTestKit.client(GridTestKit.people, 80);
    const fixture = await GridTestKit.render(client);
    await GridTestKit.clickPage(fixture, 3);

    fixture.componentInstance.fields.set({ name: 'al' });
    await GridTestKit.settle(fixture);

    expect(GridTestKit.calls(client).at(-1)).toMatchObject({ fields: { name: 'al' }, pageIndex: 0 });
  });

  it('sends the advance filter and searches from the first page when it changes', async () => {
    const client = GridTestKit.client(GridTestKit.people, 80);
    const fixture = await GridTestKit.render(client);
    await GridTestKit.clickPage(fixture, 3);

    fixture.componentInstance.filter.set({
      logic: 1,
      negate: false,
      clauses: [{ field: 'name', operator: 2, value: 'a' }],
    });
    await GridTestKit.settle(fixture);

    expect(GridTestKit.calls(client).at(-1)).toMatchObject({
      filter: { logic: 1, negate: false, clauses: [{ field: 'name', operator: 2, value: 'a' }] },
      pageIndex: 0,
    });
  });

  it('loads again from the new client', async () => {
    const first = GridTestKit.client(GridTestKit.people);
    const second = GridTestKit.client([{ id: 9, name: 'Reza', address: null, born: null }]);
    const fixture = await GridTestKit.render(first);

    fixture.componentInstance.client.set(second);
    await GridTestKit.settle(fixture);

    expect(second.$getAll).toHaveBeenCalledTimes(1);
    expect(GridTestKit.cells(fixture)).toEqual([['Reza', '', 'unknown']]);
  });

  it('reload fetches the current page again', async () => {
    const client = GridTestKit.client(GridTestKit.people, 80);
    const fixture = await GridTestKit.render(client);
    await GridTestKit.clickPage(fixture, 2);

    fixture.componentInstance.grid.reload();

    expect(GridTestKit.calls(client).at(-1)).toMatchObject({ pageIndex: 1 });
    expect(client.$getAll).toHaveBeenCalledTimes(3);
  });

  it('shows the user message of a failure envelope and empties the grid', async () => {
    const message = TestBed.inject(NzMessageService);
    const error = vi.spyOn(message, 'error').mockReturnValue(undefined as never);
    const client = { $getAll: vi.fn(() => of(ControlTestKit.failed<GridResult<Person>>('Not allowed'))) };

    const fixture = await GridTestKit.render(client as never);

    expect(error).toHaveBeenCalledWith('Not allowed');
    expect(GridTestKit.cells(fixture)).toEqual([]);
    expect(fixture.componentInstance.loaded).toEqual([]);
  });

  it('shows a meaningful message when the page is empty, and takes it from the emptyText input', async () => {
    const fixture = await GridTestKit.render(GridTestKit.client([]));

    const placeholder = () =>
      (fixture.nativeElement as HTMLElement).querySelector('.ant-table-placeholder')?.textContent?.trim();
    expect(placeholder()).toBe('No data');

    fixture.componentInstance.emptyText.set('Nothing to show');
    await GridTestKit.settle(fixture);
    expect(placeholder()).toBe('Nothing to show');
  });

  it('hides the pager while there are no rows', async () => {
    const fixture = await GridTestKit.render(GridTestKit.client([]));

    expect((fixture.nativeElement as HTMLElement).querySelector('.s-grid-pager')).toBeNull();
  });

  it('labels the pager in English and takes the strings from labels', async () => {
    const fixture = await GridTestKit.render(GridTestKit.client(GridTestKit.people, 80));
    const sizeSelect = fixture.debugElement.query(By.directive(SardanapalSelectComponent))
      .componentInstance as SardanapalSelectComponent;
    const prev = GridTestKit.pagerButton(fixture, '.s-grid-prev');
    const next = GridTestKit.pagerButton(fixture, '.s-grid-next');

    expect(sizeSelect.options.map((option) => String(option.value))).toEqual([
      '10 / page',
      '25 / page',
      '50 / page',
      '100 / page',
    ]);
    expect(prev.title).toBe('Previous page');
    expect(next.title).toBe('Next page');

    fixture.componentInstance.labels.set({ perPage: 'rows', previousPage: 'Go back' });
    await GridTestKit.settle(fixture);

    expect(sizeSelect.options.map((option) => String(option.value))).toEqual([
      '10 rows',
      '25 rows',
      '50 rows',
      '100 rows',
    ]);
    expect(prev.title).toBe('Go back');
  });

  it('opens a window around the current page and jumps five pages on the ellipsis', async () => {
    const client = GridTestKit.client(GridTestKit.people, 800); // 32 pages of 25
    const fixture = await GridTestKit.render(client);

    expect(GridTestKit.pageItems(fixture)).toEqual(['1', '2', '3', '4', '5', '…', '32']);

    await GridTestKit.clickJump(fixture, 'after');
    expect(GridTestKit.pageItems(fixture)).toEqual(['1', '…', '5', '6', '7', '…', '32']);
    expect(GridTestKit.calls(client).at(-1)).toMatchObject({ pageIndex: 5 });

    await GridTestKit.clickJump(fixture, 'before');
    expect(GridTestKit.pageItems(fixture)).toEqual(['1', '2', '3', '4', '5', '…', '32']);
    expect(GridTestKit.calls(client).at(-1)).toMatchObject({ pageIndex: 0 });
  });

  it('empties the grid when the request fails and recovers on reload', async () => {
    let fail = true;
    const client = {
      $getAll: vi.fn(() =>
        fail ? throwError(() => new Error('down')) : of(ControlTestKit.page(GridTestKit.people)),
      ),
    };
    const fixture = await GridTestKit.render(client as never);
    expect(GridTestKit.cells(fixture)).toEqual([]);

    fail = false;
    fixture.componentInstance.grid.reload();
    await GridTestKit.settle(fixture);

    expect(GridTestKit.cells(fixture)).toHaveLength(2);
  });
});
