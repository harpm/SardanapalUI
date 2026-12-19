import { Component } from '@angular/core';
import { JsonPipe } from '@angular/common';
import {
  FilterFieldType,
  FilterLogic,
  FilterOperator,
  GridSearchModelFactory,
  Response,
  type FilterClause,
  type FilterGroup,
  type GridResult,
  type GridSearchModel,
  type IResponse,
} from '@harpm/sardanapal-client';
import {
  SardanapalAdvanceFilterComponent,
  SardanapalGridComponent,
  type SardanapalGridColumn,
  type SardanapalFilterField,
  type SardanapalGridSource,
} from '@harpm/sardanapal-ng';
import { of, type Observable } from 'rxjs';
import { DemoPageComponent } from './demo-page.component';
import { NzSpaceModule } from 'ng-zorro-antd/space';

interface Person {
  id: number;
  name: string;
  age: number;
  active: boolean;
  cityId: number;
}

/**
 * Applies the filter tree the way Core's `FilterExpressionBuilder` would, so
 * the demo shows the panel working before any host exists. Only the operators
 * the demo fields can take are covered.
 */
class DemoFilterEngine {
  matches(person: Person, filter: FilterGroup | null | undefined): boolean {
    if (!filter) {
      return true;
    }
    const clauseResults = (filter.clauses ?? []).map((clause) => this.matchClause(person, clause));
    const groupResults = (filter.groups ?? []).map((group) => this.matches(person, group));
    const results = [...clauseResults, ...groupResults];
    if (results.length === 0) {
      return true;
    }
    const combined = results.reduce((left, right) =>
      filter.logic === FilterLogic.Or ? left || right : left && right,
    );
    return filter.negate ? !combined : combined;
  }

  private matchClause(person: Person, clause: FilterClause): boolean {
    const left = (person as unknown as Record<string, unknown>)[clause.field ?? ''];
    switch (clause.operator) {
      case FilterOperator.Equals:
        return left === clause.value;
      case FilterOperator.NotEquals:
        return left !== clause.value;
      case FilterOperator.Contains:
        return String(left).includes(String(clause.value));
      case FilterOperator.NotContains:
        return !String(left).includes(String(clause.value));
      case FilterOperator.StartsWith:
        return String(left).startsWith(String(clause.value));
      case FilterOperator.EndsWith:
        return String(left).endsWith(String(clause.value));
      case FilterOperator.GreaterThan:
        return (left as number) > (clause.value as number);
      case FilterOperator.GreaterThanOrEqual:
        return (left as number) >= (clause.value as number);
      case FilterOperator.LessThan:
        return (left as number) < (clause.value as number);
      case FilterOperator.LessThanOrEqual:
        return (left as number) <= (clause.value as number);
      case FilterOperator.Between:
        return (left as number) >= (clause.value as number) && (left as number) <= (clause.upperValue as number);
      case FilterOperator.In:
        return Array.isArray(clause.value) && clause.value.includes(left);
      case FilterOperator.IsEmpty:
        return left === null || left === undefined || left === '';
      case FilterOperator.IsNotEmpty:
        return !(left === null || left === undefined || left === '');
      default:
        return true;
    }
  }
}

/** Local rows that stand in for a host until the demo gets a mock adapter. */
class DemoPeople implements SardanapalGridSource<Person> {
  private static readonly rows: Person[] = [
    { id: 1, name: 'Ali', age: 31, active: true, cityId: 10 },
    { id: 2, name: 'Sara', age: 27, active: false, cityId: 11 },
    { id: 3, name: 'Reza', age: 45, active: true, cityId: 12 },
    { id: 4, name: 'Nima', age: 19, active: false, cityId: 10 },
    { id: 5, name: 'Mina', age: 33, active: true, cityId: 11 },
    { id: 6, name: 'Hana', age: 22, active: true, cityId: 12 },
    { id: 7, name: 'Kaveh', age: 60, active: false, cityId: 10 },
    { id: 8, name: 'Laleh', age: 38, active: true, cityId: 11 },
    { id: 9, name: 'Omid', age: 29, active: false, cityId: 12 },
    { id: 10, name: 'Parisa', age: 41, active: true, cityId: 10 },
  ];

  private readonly engine = new DemoFilterEngine();

  $getAll(model?: Partial<GridSearchModel> | null): Observable<IResponse<GridResult<Person>>> {
    const search = GridSearchModelFactory.create(model);
    let rows = DemoPeople.rows.filter((person) => this.engine.matches(person, search.filter ?? null));
    const sortId = search.sortId as keyof Person | undefined;
    if (sortId) {
      rows = [...rows].sort((left, right) => DemoPeople.compare(left, right, sortId));
      if (!search.sortAscending) {
        rows.reverse();
      }
    }
    const start = search.pageIndex * search.pageSize;
    const page = search.pageSize === 0 ? rows : rows.slice(start, start + search.pageSize);
    const data: GridResult<Person> = {
      list: page,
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

/** The advance filter builder wired to a grid, with the wire model shown. */
@Component({
  selector: 'app-advance-filter-page',
  imports: [DemoPageComponent, JsonPipe, SardanapalAdvanceFilterComponent, SardanapalGridComponent, NzSpaceModule],
  template: `
    <app-demo-page
      selector="s-advance-filter"
      title="Advance filter"
      lead="Builds the Core advance filter: clauses on filterable fields under And/Or groups that nest and negate. Search and Clear are the only commits, so the grid reloads when the user says so, not on every keystroke."
    >
      <s-advance-filter [fields]="fields" [(filter)]="filter" [maxDepth]="4" />
      <nz-space/>
      <pre class="wire">{{ filter | json }}</pre>
      <s-grid [client]="people" [columns]="columns" [filter]="filter" [pageSize]="5" [pageSizeOptions]="[5, 10, 25]" />
    </app-demo-page>
  `,
  styles: `
    .wire {
      margin: 0 0 16px;
      padding: 8px 12px;
      background: rgba(0, 0, 0, 0.04);
      border-radius: 6px;
      font-size: 12px;
      overflow: auto;
      max-width: 100%;
    }
  `,
})
export class AdvanceFilterPageComponent {
  protected readonly people = new DemoPeople();
  protected filter: FilterGroup | null = null;
  protected readonly fields: SardanapalFilterField[] = [
    { field: 'name', title: 'Name', type: FilterFieldType.Text },
    { field: 'age', title: 'Age', type: FilterFieldType.Number },
    { field: 'active', title: 'Active', type: FilterFieldType.Boolean },
    {
      field: 'cityId',
      title: 'City',
      type: FilterFieldType.Select,
      options: [
        { key: 10, value: 'Tehran' },
        { key: 11, value: 'Shiraz' },
        { key: 12, value: 'Rasht' },
      ],
    },
  ];
  protected readonly columns: SardanapalGridColumn<Person>[] = [
    { field: 'name', title: 'Name', sortable: true },
    { field: 'age', title: 'Age', sortable: true },
    { field: 'active', title: 'Active' },
    { field: 'cityId', title: 'City' },
  ];
}
