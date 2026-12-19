import { Component, signal, type DebugElement } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  FilterFieldType,
  FilterLogic,
  FilterOperator,
  type FilterGroup,
} from '@harpm/sardanapal-client';
import { NzInputNumberComponent } from 'ng-zorro-antd/input-number';
import { NzRadioGroupComponent } from 'ng-zorro-antd/radio';
import { NzSelectComponent } from 'ng-zorro-antd/select';
import { NzSwitchComponent } from 'ng-zorro-antd/switch';
import { beforeEach, describe, expect, it } from 'vitest';
import { SardanapalAdvanceFilterComponent, SardanapalSelectComponent } from '../../../public-api';
import type { SardanapalFilterField } from '../../../public-api';
import { ControlTestKit } from '../test-kit';

@Component({
  imports: [SardanapalAdvanceFilterComponent],
  template: `
    <s-advance-filter
      [fields]="fields"
      [filter]="applied()"
      (filterChange)="onFilterChange($event)"
    />
  `,
})
class AdvanceFilterHostComponent {
  readonly fields: SardanapalFilterField[] = [
    { field: 'name', title: 'Name', type: FilterFieldType.Text },
    { field: 'age', title: 'Age', type: FilterFieldType.Number },
    {
      field: 'cityId',
      title: 'City',
      type: FilterFieldType.Select,
      options: [
        { key: 1, value: 'Tehran' },
        { key: 2, value: 'Shiraz' },
      ],
    },
    { field: 'active', title: 'Active', type: FilterFieldType.Boolean },
  ];
  readonly applied = signal<FilterGroup | null>(null);
  readonly emitted: (FilterGroup | null)[] = [];

  onFilterChange(filter: FilterGroup | null): void {
    this.emitted.push(filter);
    this.applied.set(filter);
  }
}

class AdvanceFilterTestKit {
  static async render(): Promise<ComponentFixture<AdvanceFilterHostComponent>> {
    const fixture = TestBed.createComponent(AdvanceFilterHostComponent);
    await AdvanceFilterTestKit.settle(fixture);
    return fixture;
  }

  static async settle(fixture: ComponentFixture<unknown>): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  /** The `nz-select` widgets in DOM order: field, operator, then value editors. */
  static selects(fixture: ComponentFixture<unknown>): DebugElement[] {
    return fixture.debugElement.queryAll(By.directive(NzSelectComponent));
  }

  static sSelects(fixture: ComponentFixture<unknown>): SardanapalSelectComponent[] {
    return fixture.debugElement
      .queryAll(By.directive(SardanapalSelectComponent))
      .map((element) => element.componentInstance as SardanapalSelectComponent);
  }

  /** The operator keys the operator select offers for the condition being edited. */
  static operatorKeys(fixture: ComponentFixture<unknown>): FilterOperator[] {
    return AdvanceFilterTestKit.sSelects(fixture)[1].options.map((option) => option.key as FilterOperator);
  }

  static async pick(
    fixture: ComponentFixture<unknown>,
    select: DebugElement,
    value: unknown,
  ): Promise<void> {
    select.triggerEventHandler('ngModelChange', value);
    await AdvanceFilterTestKit.settle(fixture);
  }

  /** The group's own add button with the given aria-label, so nested groups stay out of the query. */
  static addButton(container: HTMLElement, label: string): HTMLButtonElement | undefined {
    return Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (button) =>
        (button.getAttribute('aria-label') ?? '').includes(label) &&
        button.closest('.advance-filter-group') === container,
    );
  }

  static async click(
    fixture: ComponentFixture<unknown>,
    container: HTMLElement,
    text: string,
  ): Promise<void> {
    const button = AdvanceFilterTestKit.addButton(container, text);
    if (!button) {
      throw new Error(`no "${text}" button in the group`);
    }
    button.click();
    await AdvanceFilterTestKit.settle(fixture);
  }

  /** Clicks Search or Clear, which sit on the panel rather than inside a group. */
  static async clickAction(fixture: ComponentFixture<unknown>, text: string): Promise<void> {
    const bar = (fixture.nativeElement as HTMLElement).querySelector('.advance-filter-actions');
    const button = bar
      ? Array.from(bar.querySelectorAll('button')).find((element) => (element.textContent ?? '').includes(text))
      : undefined;
    if (!button) {
      throw new Error(`no "${text}" button on the panel`);
    }
    button.click();
    await AdvanceFilterTestKit.settle(fixture);
  }

  static valueInputs(fixture: ComponentFixture<unknown>): HTMLInputElement[] {
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input')).filter(
      (input) => input.placeholder === 'Value',
    );
  }

  static numbers(fixture: ComponentFixture<unknown>): DebugElement[] {
    return fixture.debugElement.queryAll(By.directive(NzInputNumberComponent));
  }

  static radios(fixture: ComponentFixture<unknown>): DebugElement[] {
    return fixture.debugElement.queryAll(By.directive(NzRadioGroupComponent));
  }

  static switches(fixture: ComponentFixture<unknown>): DebugElement[] {
    return fixture.debugElement.queryAll(By.directive(NzSwitchComponent));
  }

  static rows(fixture: ComponentFixture<unknown>): number {
    return (fixture.nativeElement as HTMLElement).querySelectorAll('.advance-filter-row').length;
  }

  static root(fixture: ComponentFixture<unknown>): HTMLElement {
    return (fixture.nativeElement as HTMLElement).querySelector('.advance-filter-group:not(.advance-filter-sub)') as HTMLElement;
  }

  static subs(fixture: ComponentFixture<unknown>): HTMLElement[] {
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.advance-filter-sub'));
  }
}

describe('s-advance-filter', () => {
  beforeEach(() => ControlTestKit.installBrowserStubs());

  it('adds a condition, edits it and removes it', async () => {
    const fixture = await AdvanceFilterTestKit.render();
    const root = AdvanceFilterTestKit.root(fixture);
    expect(AdvanceFilterTestKit.rows(fixture)).toBe(0);

    await AdvanceFilterTestKit.click(fixture, root, 'Add condition');
    expect(AdvanceFilterTestKit.rows(fixture)).toBe(1);
    expect(AdvanceFilterTestKit.selects(fixture)).toHaveLength(2);

    await AdvanceFilterTestKit.pick(fixture, AdvanceFilterTestKit.selects(fixture)[0], 'name');
    await AdvanceFilterTestKit.pick(fixture, AdvanceFilterTestKit.selects(fixture)[1], FilterOperator.Contains);
    const input = AdvanceFilterTestKit.valueInputs(fixture)[0];
    expect(input).toBeTruthy();
    ControlTestKit.type(input, 'Ali');
    await AdvanceFilterTestKit.settle(fixture);
    expect(input.value).toBe('Ali');

    (root.querySelector('button.advance-filter-remove-clause') as HTMLButtonElement).click();
    await AdvanceFilterTestKit.settle(fixture);
    expect(AdvanceFilterTestKit.rows(fixture)).toBe(0);
  });

  it('hides the Not switch and the group plus until the group has a condition', async () => {
    const fixture = await AdvanceFilterTestKit.render();
    const root = AdvanceFilterTestKit.root(fixture);

    expect(AdvanceFilterTestKit.switches(fixture)).toHaveLength(0);
    expect(AdvanceFilterTestKit.addButton(root, 'Add group')).toBeUndefined();

    await AdvanceFilterTestKit.click(fixture, root, 'Add condition');
    expect(AdvanceFilterTestKit.switches(fixture)).toHaveLength(1);
    expect(AdvanceFilterTestKit.addButton(root, 'Add group')).toBeTruthy();

    (root.querySelector('button.advance-filter-remove-clause') as HTMLButtonElement).click();
    await AdvanceFilterTestKit.settle(fixture);
    expect(AdvanceFilterTestKit.switches(fixture)).toHaveLength(0);
    expect(AdvanceFilterTestKit.addButton(root, 'Add group')).toBeUndefined();
  });

  it('shows the Add condition circle only on the last row', async () => {
    const fixture = await AdvanceFilterTestKit.render();
    const root = AdvanceFilterTestKit.root(fixture);

    expect(root.querySelector('.advance-filter-empty button.advance-filter-add-clause')).toBeTruthy();
    expect(root.querySelectorAll('.advance-filter-row button.advance-filter-add-clause')).toHaveLength(0);

    await AdvanceFilterTestKit.click(fixture, root, 'Add condition');
    await AdvanceFilterTestKit.click(fixture, root, 'Add condition');
    const rows = root.querySelectorAll('.advance-filter-row');
    expect(rows).toHaveLength(2);
    expect(root.querySelector('.advance-filter-empty')).toBeNull();
    expect(rows[0].querySelector('button.advance-filter-add-clause')).toBeNull();
    expect(rows[1].querySelector('button.advance-filter-add-clause')).toBeTruthy();
  });

  it('apply emits the cleaned filter and clear emits null', async () => {
    const fixture = await AdvanceFilterTestKit.render();
    const host = fixture.componentInstance;
    const root = AdvanceFilterTestKit.root(fixture);

    await AdvanceFilterTestKit.click(fixture, root, 'Add condition');
    await AdvanceFilterTestKit.pick(fixture, AdvanceFilterTestKit.selects(fixture)[0], 'name');
    await AdvanceFilterTestKit.pick(fixture, AdvanceFilterTestKit.selects(fixture)[1], FilterOperator.Contains);
    ControlTestKit.type(AdvanceFilterTestKit.valueInputs(fixture)[0], 'Ali');
    await AdvanceFilterTestKit.settle(fixture);
    await AdvanceFilterTestKit.click(fixture, root, 'Add condition');

    await AdvanceFilterTestKit.clickAction(fixture, 'Search');
    expect(host.emitted).toEqual([
      {
        logic: FilterLogic.And,
        negate: false,
        clauses: [{ field: 'name', operator: FilterOperator.Contains, value: 'Ali' }],
        groups: [],
      },
    ]);

    await AdvanceFilterTestKit.clickAction(fixture, 'Clear');
    expect(host.emitted.at(-1)).toBeNull();
    expect(AdvanceFilterTestKit.rows(fixture)).toBe(0);
  });

  it('apply with nothing complete emits null', async () => {
    const fixture = await AdvanceFilterTestKit.render();
    const root = AdvanceFilterTestKit.root(fixture);

    await AdvanceFilterTestKit.click(fixture, root, 'Add condition');
    await AdvanceFilterTestKit.clickAction(fixture, 'Search');

    expect(fixture.componentInstance.emitted).toEqual([null]);
  });

  it('tells the operator select why it is empty before a field is picked', async () => {
    const fixture = await AdvanceFilterTestKit.render();
    const root = AdvanceFilterTestKit.root(fixture);

    await AdvanceFilterTestKit.click(fixture, root, 'Add condition');

    expect(AdvanceFilterTestKit.operatorKeys(fixture)).toEqual([]);
    expect(AdvanceFilterTestKit.sSelects(fixture)[1].notFoundText).toBe('Select a field first');
  });

  it('offers operators by field type and resets an operator the new type cannot take', async () => {
    const fixture = await AdvanceFilterTestKit.render();
    const root = AdvanceFilterTestKit.root(fixture);

    await AdvanceFilterTestKit.click(fixture, root, 'Add condition');
    const fieldSelect = AdvanceFilterTestKit.selects(fixture)[0];

    await AdvanceFilterTestKit.pick(fixture, fieldSelect, 'name');
    const nameOperators = AdvanceFilterTestKit.operatorKeys(fixture);
    expect(nameOperators).toContain(FilterOperator.Contains);
    expect(nameOperators).not.toContain(FilterOperator.Between);

    await AdvanceFilterTestKit.pick(fixture, AdvanceFilterTestKit.selects(fixture)[1], FilterOperator.Contains);
    await AdvanceFilterTestKit.pick(fixture, fieldSelect, 'age');
    const ageOperators = AdvanceFilterTestKit.operatorKeys(fixture);
    expect(ageOperators).toContain(FilterOperator.Between);
    expect(ageOperators).not.toContain(FilterOperator.Contains);

    AdvanceFilterTestKit.numbers(fixture)[0].triggerEventHandler('ngModelChange', 5);
    await AdvanceFilterTestKit.settle(fixture);
    await AdvanceFilterTestKit.clickAction(fixture, 'Search');

    expect(fixture.componentInstance.emitted.at(-1)).toMatchObject({
      clauses: [{ field: 'age', operator: FilterOperator.Equals, value: 5 }],
    });
  });

  it('shows two inputs for Between and sends both bounds', async () => {
    const fixture = await AdvanceFilterTestKit.render();
    const root = AdvanceFilterTestKit.root(fixture);

    await AdvanceFilterTestKit.click(fixture, root, 'Add condition');
    await AdvanceFilterTestKit.pick(fixture, AdvanceFilterTestKit.selects(fixture)[0], 'age');
    await AdvanceFilterTestKit.pick(fixture, AdvanceFilterTestKit.selects(fixture)[1], FilterOperator.Between);

    expect(AdvanceFilterTestKit.numbers(fixture)).toHaveLength(2);

    AdvanceFilterTestKit.numbers(fixture)[0].triggerEventHandler('ngModelChange', 10);
    AdvanceFilterTestKit.numbers(fixture)[1].triggerEventHandler('ngModelChange', 20);
    await AdvanceFilterTestKit.settle(fixture);
    await AdvanceFilterTestKit.clickAction(fixture, 'Search');

    expect(fixture.componentInstance.emitted.at(-1)).toEqual({
      logic: FilterLogic.And,
      negate: false,
      clauses: [{ field: 'age', operator: FilterOperator.Between, value: 10, upperValue: 20 }],
      groups: [],
    });
  });

  it('maps the yes/no editor to booleans and the select editor to keys', async () => {
    const fixture = await AdvanceFilterTestKit.render();
    const root = AdvanceFilterTestKit.root(fixture);

    await AdvanceFilterTestKit.click(fixture, root, 'Add condition');
    await AdvanceFilterTestKit.pick(fixture, AdvanceFilterTestKit.selects(fixture)[0], 'active');
    await AdvanceFilterTestKit.pick(fixture, AdvanceFilterTestKit.selects(fixture)[2], 'true');
    await AdvanceFilterTestKit.clickAction(fixture, 'Search');

    expect(fixture.componentInstance.emitted.at(-1)).toMatchObject({
      clauses: [{ field: 'active', operator: FilterOperator.Equals, value: true }],
    });

    await AdvanceFilterTestKit.clickAction(fixture, 'Clear');
    await AdvanceFilterTestKit.click(fixture, root, 'Add condition');
    await AdvanceFilterTestKit.pick(fixture, AdvanceFilterTestKit.selects(fixture)[0], 'cityId');
    await AdvanceFilterTestKit.pick(fixture, AdvanceFilterTestKit.selects(fixture)[1], FilterOperator.In);
    expect(AdvanceFilterTestKit.sSelects(fixture)[2].multiple).toBe(true);
    await AdvanceFilterTestKit.pick(fixture, AdvanceFilterTestKit.selects(fixture)[2], [1, 2]);
    await AdvanceFilterTestKit.clickAction(fixture, 'Search');

    expect(fixture.componentInstance.emitted.at(-1)).toMatchObject({
      clauses: [{ field: 'cityId', operator: FilterOperator.In, value: [1, 2] }],
    });
  });

  it('nests groups and sends their logic and negate', async () => {
    const fixture = await AdvanceFilterTestKit.render();
    const host = fixture.componentInstance;
    const root = AdvanceFilterTestKit.root(fixture);

    await AdvanceFilterTestKit.click(fixture, root, 'Add condition');
    await AdvanceFilterTestKit.pick(fixture, AdvanceFilterTestKit.selects(fixture)[0], 'name');
    await AdvanceFilterTestKit.pick(fixture, AdvanceFilterTestKit.selects(fixture)[1], FilterOperator.Contains);
    ControlTestKit.type(AdvanceFilterTestKit.valueInputs(fixture)[0], 'Ali');
    await AdvanceFilterTestKit.settle(fixture);

    await AdvanceFilterTestKit.click(fixture, root, 'Add group');
    const sub = AdvanceFilterTestKit.subs(fixture)[0];
    expect(sub).toBeTruthy();
    expect(AdvanceFilterTestKit.radios(fixture)).toHaveLength(2);

    await AdvanceFilterTestKit.click(fixture, sub, 'Add condition');
    const subSelects = fixture.debugElement
      .queryAll(By.directive(NzSelectComponent))
      .filter((select) => sub.contains(select.nativeElement));
    await AdvanceFilterTestKit.pick(fixture, subSelects[0], 'age');
    await AdvanceFilterTestKit.pick(fixture, subSelects[1], FilterOperator.GreaterThan);
    AdvanceFilterTestKit.numbers(fixture)[0].triggerEventHandler('ngModelChange', 30);
    await AdvanceFilterTestKit.settle(fixture);

    AdvanceFilterTestKit.radios(fixture)[1].triggerEventHandler('ngModelChange', FilterLogic.Or);
    AdvanceFilterTestKit.switches(fixture)[1].triggerEventHandler('ngModelChange', true);
    await AdvanceFilterTestKit.settle(fixture);

    await AdvanceFilterTestKit.clickAction(fixture, 'Search');

    expect(host.emitted.at(-1)).toEqual({
      logic: FilterLogic.And,
      negate: false,
      clauses: [{ field: 'name', operator: FilterOperator.Contains, value: 'Ali' }],
      groups: [
        {
          logic: FilterLogic.Or,
          negate: true,
          clauses: [{ field: 'age', operator: FilterOperator.GreaterThan, value: 30 }],
          groups: [],
        },
      ],
    });
  });

  it('removes a sub-group and stops offering groups at maxDepth', async () => {
    const fixture = await AdvanceFilterTestKit.render();
    const root = AdvanceFilterTestKit.root(fixture);

    await AdvanceFilterTestKit.click(fixture, root, 'Add condition');
    await AdvanceFilterTestKit.click(fixture, root, 'Add group');
    let subs = AdvanceFilterTestKit.subs(fixture);
    expect(subs).toHaveLength(1);

    await AdvanceFilterTestKit.click(fixture, subs[0], 'Add condition');
    expect(AdvanceFilterTestKit.addButton(subs[0], 'Add group')).toBeTruthy();
    await AdvanceFilterTestKit.click(fixture, subs[0], 'Add group');
    subs = AdvanceFilterTestKit.subs(fixture);
    expect(subs).toHaveLength(2);

    await AdvanceFilterTestKit.click(fixture, subs[1], 'Add condition');
    expect(AdvanceFilterTestKit.addButton(subs[1], 'Add group')).toBeUndefined();

    (subs[0].querySelector('button.advance-filter-remove-group') as HTMLButtonElement).click();
    await AdvanceFilterTestKit.settle(fixture);
    expect(AdvanceFilterTestKit.subs(fixture)).toHaveLength(0);
  });

  it('populates the draft from the filter input and keeps edits across a two-way round trip', async () => {
    const fixture = await AdvanceFilterTestKit.render();
    const host = fixture.componentInstance;
    const root = AdvanceFilterTestKit.root(fixture);

    host.applied.set({
      logic: FilterLogic.And,
      negate: false,
      clauses: [{ field: 'name', operator: FilterOperator.Contains, value: 'a' }],
    });
    await AdvanceFilterTestKit.settle(fixture);
    expect(AdvanceFilterTestKit.rows(fixture)).toBe(1);
    expect(AdvanceFilterTestKit.valueInputs(fixture)[0].value).toBe('a');

    await AdvanceFilterTestKit.click(fixture, root, 'Add condition');
    await AdvanceFilterTestKit.clickAction(fixture, 'Search');
    expect(host.emitted.at(-1)?.clauses).toHaveLength(1);
    await AdvanceFilterTestKit.settle(fixture);
    expect(AdvanceFilterTestKit.rows(fixture)).toBe(2);

    host.applied.set({
      logic: FilterLogic.And,
      negate: false,
      clauses: [
        { field: 'age', operator: FilterOperator.Equals, value: 1 },
        { field: 'name', operator: FilterOperator.Equals, value: 'x' },
      ],
    });
    await AdvanceFilterTestKit.settle(fixture);
    expect(AdvanceFilterTestKit.rows(fixture)).toBe(2);
    expect(AdvanceFilterTestKit.valueInputs(fixture).map((input) => input.value)).toEqual(['1', 'x']);
  });
});
