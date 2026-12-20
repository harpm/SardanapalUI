import { Component, signal } from '@angular/core';
import {
  GridSearchModelFactory,
  Response,
  type GridResult,
  type GridSearchModel,
  type IResponse,
} from '@harpm/sardanapal-client';
import {
  SardanapalAlign,
  SardanapalGridComponent,
  type SardanapalGridColumn,
  type SardanapalGridSource,
} from '@harpm/sardanapal-ng';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { of, type Observable } from 'rxjs';
import { DemoPageComponent } from './demo-page.component';

interface Person {
  id: number;
  name: string;
  age: number;
}

/** Local rows that stand in for a host until the demo gets a mock adapter. */
class DemoPeople implements SardanapalGridSource<Person> {
  private static readonly rows: Person[] = [
    { id: 1, name: 'Ali', age: 31 },
    { id: 2, name: 'Sara', age: 27 },
    { id: 3, name: 'Reza', age: 45 },
  ];

  $getAll(model?: Partial<GridSearchModel> | null): Observable<IResponse<GridResult<Person>>> {
    const search = GridSearchModelFactory.create(model);
    const rows = [...DemoPeople.rows];
    const sortId = search.sortId as keyof Person | undefined;
    if (sortId) {
      rows.sort((left, right) => DemoPeople.compare(left, right, sortId));
      if (!search.sortAscending) {
        rows.reverse();
      }
    }
    const data: GridResult<Person> = {
      list: rows,
      searchModel: { ...search, totalCount: rows.length },
    };
    return of(new Response({ statusCode: 0, data }));
  }

  private static compare(left: Person, right: Person, sortId: keyof Person): number {
    if (left[sortId] > right[sortId]) {
      return 1;
    }
    if (left[sortId] < right[sortId]) {
      return -1;
    }
    return 0;
  }
}

/** Grid backed by local rows, with paging and sorting. */
@Component({
  selector: 'app-grid-page',
  imports: [DemoPageComponent, NzButtonModule, SardanapalGridComponent],
  template: `
    <app-demo-page
      selector="s-grid"
      title="Grid"
      lead="Sort and page local sample rows through getAll. Use the Details column to inspect a row."
    >
      <ng-template #personActions let-person>
        <button
          nz-button
          nzSize="small"
          type="button"
          [attr.aria-label]="'View details for ' + person.name"
          (click)="selectedPerson.set(person)"
        >
          View
        </button>
      </ng-template>

      <s-grid
        [client]="people"
        [columns]="columns"
        [pageSizeOptions]="[10, 25]"
        [rowActions]="personActions"
        rowActionsTitle="Details"
      />

      <div role="status">
        @if (selectedPerson(); as person) {
          <p><strong>{{ person.name }}</strong> · Age {{ person.age }} · ID {{ person.id }}</p>
        }
      </div>
    </app-demo-page>
  `,
})
export class GridPageComponent {
  protected readonly people = new DemoPeople();
  protected readonly selectedPerson = signal<Person | null>(null);
  protected readonly columns: SardanapalGridColumn<Person>[] = [
    { field: 'name', title: 'Name', sortable: true },
    { field: 'age', title: 'Age', sortable: true, align: SardanapalAlign.Right },
  ];
}
