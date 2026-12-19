import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  signal,
  type OnChanges,
  type SimpleChanges,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  FilterGroupFactory,
  FilterLogic,
  FilterOperator,
  FilterFieldType,
  SardanapalFilterNormalizer,
  SardanapalFilterOperators,
  type FilterClause,
  type FilterGroup,
  type SelectOption,
} from '@harpm/sardanapal-client';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzRadioModule } from 'ng-zorro-antd/radio';
import { NzSwitchModule } from 'ng-zorro-antd/switch';
import type { SardanapalAdvanceFilterLabels, SardanapalFilterField } from '../../models/models';
import { SardanapalControlSize } from '../../types/types';
import { SardanapalDateComponent } from '../date/date.component';
import { SardanapalNumericComponent } from '../numeric/numeric.component';
import { SardanapalSelectComponent } from '../select/select.component';
import { SardanapalTextBoxComponent } from '../text-box/text-box.component';

/**
 * Builds the Core advance filter (`GridSearchModelVM.Filter`): clauses on
 * `[Filterable]` fields under And/Or groups that can be nested and negated.
 *
 * Not a value accessor, like `s-login`: the edits stay in an internal draft
 * and `filterChange` emits only on Apply or Clear, so `[(filter)]` bound to
 * `s-grid` reloads the page only when the user commits. Incomplete clauses
 * (a missing field or value, a `Between` without both bounds, an empty `In`)
 * are dropped by `SardanapalFilterNormalizer` instead of failing the request.
 */
@Component({
  selector: 's-advance-filter',
  imports: [
    FormsModule,
    NgTemplateOutlet,
    NzButtonModule,
    NzRadioModule,
    NzSwitchModule,
    SardanapalDateComponent,
    SardanapalNumericComponent,
    SardanapalSelectComponent,
    SardanapalTextBoxComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './advance-filter.component.html',
  styleUrl: './advance-filter.component.css',
})
export class SardanapalAdvanceFilterComponent implements OnChanges {
  /** Fields the user can filter on. `field` must match a `[Filterable]` property, case-sensitively. */
  @Input({ required: true }) fields!: ReadonlyArray<SardanapalFilterField>;
  /** The applied filter. `[(filter)]` writes back what Apply or Clear emitted. */
  @Input() filter: FilterGroup | null = null;
  /** Replaces any English string the panel shows. */
  @Input() labels: SardanapalAdvanceFilterLabels = {};
  @Input() size = SardanapalControlSize.Default;
  /** Deepest group level offered. The root group is level 0. Default 3. */
  @Input() maxDepth = 3;

  /** Emits the cleaned filter on Apply, or `null` on Clear. */
  @Output() readonly filterChange = new EventEmitter<FilterGroup | null>();

  protected readonly logic = FilterLogic;
  protected readonly fieldTypes = FilterFieldType;

  protected readonly draft = signal<FilterGroup>(FilterGroupFactory.create());
  protected readonly fieldOptions = signal<SelectOption<string>[]>([]);

  private readonly fieldDefs = signal<Map<string, SardanapalFilterField>>(new Map());
  /** The last value this component emitted, so a `[(filter)]` write-back does not re-sync the draft. */
  private lastEmitted: FilterGroup | null = null;

  private static readonly defaultLabels: Record<Exclude<keyof SardanapalAdvanceFilterLabels, 'operators'>, string> = {
    and: 'And',
    or: 'Or',
    not: 'Not',
    addCondition: 'Add condition',
    addGroup: 'Add group',
    remove: 'Remove',
    search: 'Search',
    clear: 'Clear',
    betweenAnd: 'and',
    field: 'Field',
    operator: 'Operator',
    value: 'Value',
    yes: 'Yes',
    no: 'No',
    noOperators: 'Select a field first',
  };

  private static readonly defaultOperatorNames: Record<FilterOperator, string> = {
    [FilterOperator.Equals]: 'Equals',
    [FilterOperator.NotEquals]: 'Not equals',
    [FilterOperator.Contains]: 'Contains',
    [FilterOperator.NotContains]: 'Does not contain',
    [FilterOperator.StartsWith]: 'Starts with',
    [FilterOperator.EndsWith]: 'Ends with',
    [FilterOperator.GreaterThan]: 'Greater than',
    [FilterOperator.GreaterThanOrEqual]: 'Greater than or equal',
    [FilterOperator.LessThan]: 'Less than',
    [FilterOperator.LessThanOrEqual]: 'Less than or equal',
    [FilterOperator.Between]: 'Between',
    [FilterOperator.In]: 'In',
    [FilterOperator.IsEmpty]: 'Is empty',
    [FilterOperator.IsNotEmpty]: 'Is not empty',
  };

  ngOnChanges(changes: SimpleChanges): void {
    if ('fields' in changes) {
      const defs = new Map<string, SardanapalFilterField>();
      const options: SelectOption<string>[] = [];
      for (const field of this.fields) {
        defs.set(field.field, field);
        options.push({ key: field.field, value: field.title });
      }
      this.fieldDefs.set(defs);
      this.fieldOptions.set(options);
    }
    if ('filter' in changes && changes['filter'].currentValue !== this.lastEmitted) {
      this.draft.set(SardanapalFilterNormalizer.clone(this.filter) ?? FilterGroupFactory.create());
    }
  }

  protected labelOf(key: Exclude<keyof SardanapalAdvanceFilterLabels, 'operators'>): string {
    return this.labels[key] ?? SardanapalAdvanceFilterComponent.defaultLabels[key];
  }

  protected operatorLabelOf(operator: FilterOperator): string {
    return this.labels.operators?.[operator] ?? SardanapalAdvanceFilterComponent.defaultOperatorNames[operator];
  }

  /** `nz-switch` takes no `large` size. */
  protected switchSize(): 'default' | 'small' {
    return this.size === SardanapalControlSize.Small ? 'small' : 'default';
  }

  protected canAddGroup(depth: number): boolean {
    return depth + 1 < this.maxDepth;
  }

  /** Negating an empty group means nothing, so the Not switch appears only once there is something to negate. */
  protected hasConditions(group: FilterGroup): boolean {
    return (group.clauses?.length ?? 0) > 0 || (group.groups?.length ?? 0) > 0;
  }

  protected addClause(group: FilterGroup): void {
    (group.clauses ??= []).push(FilterGroupFactory.createClause());
    this.touch();
  }

  protected removeClause(group: FilterGroup, index: number): void {
    group.clauses?.splice(index, 1);
    this.touch();
  }

  protected addGroup(group: FilterGroup, depth: number): void {
    if (!this.canAddGroup(depth)) {
      return;
    }
    (group.groups ??= []).push(FilterGroupFactory.create());
    this.touch();
  }

  protected removeGroup(parent: FilterGroup, group: FilterGroup): void {
    if (parent.groups) {
      parent.groups = parent.groups.filter((child) => child !== group);
    }
    this.touch();
  }

  protected setLogic(group: FilterGroup, logic: FilterLogic): void {
    group.logic = logic;
    this.touch();
  }

  protected setNegate(group: FilterGroup, negate: boolean): void {
    group.negate = negate;
    this.touch();
  }

  protected definitionOf(clause: FilterClause): SardanapalFilterField | undefined {
    return clause.field ? this.fieldDefs().get(clause.field) : undefined;
  }

  protected operatorOptions(clause: FilterClause): SelectOption<FilterOperator>[] {
    const definition = this.definitionOf(clause);
    if (!definition) {
      return [];
    }
    return SardanapalFilterOperators.forType(definition.type, definition.nullable).map((operator) => ({
      key: operator,
      value: this.operatorLabelOf(operator),
    }));
  }

  protected showsValue(clause: FilterClause): boolean {
    return SardanapalFilterOperators.needsValue(clause.operator);
  }

  protected showsUpperValue(clause: FilterClause): boolean {
    return SardanapalFilterOperators.needsUpperValue(clause.operator);
  }

  protected isListOperator(clause: FilterClause): boolean {
    return SardanapalFilterOperators.isList(clause.operator);
  }

  protected onFieldChange(clause: FilterClause, field: string): void {
    clause.field = field;
    const definition = this.fieldDefs().get(field);
    if (definition) {
      const allowed = SardanapalFilterOperators.forType(definition.type, definition.nullable);
      if (!allowed.includes(clause.operator)) {
        clause.operator = allowed[0];
      }
    }
    clause.value = undefined;
    clause.upperValue = undefined;
    this.touch();
  }

  protected onOperatorChange(clause: FilterClause, operator: FilterOperator): void {
    const wasList = SardanapalFilterOperators.isList(clause.operator);
    clause.operator = operator;
    if (wasList !== SardanapalFilterOperators.isList(operator)) {
      clause.value = undefined;
    }
    if (!SardanapalFilterOperators.needsValue(operator)) {
      clause.value = undefined;
    }
    if (!SardanapalFilterOperators.needsUpperValue(operator)) {
      clause.upperValue = undefined;
    }
    this.touch();
  }

  protected valueOf(clause: FilterClause, bound: 'value' | 'upperValue'): unknown {
    return clause[bound];
  }

  protected textValueOf(clause: FilterClause, bound: 'value' | 'upperValue'): string {
    return typeof clause[bound] === 'string' ? (clause[bound] as string) : '';
  }

  protected numberValueOf(clause: FilterClause, bound: 'value' | 'upperValue'): number | null {
    return typeof clause[bound] === 'number' ? (clause[bound] as number) : null;
  }

  protected dateValueOf(clause: FilterClause, bound: 'value' | 'upperValue'): Date | null {
    return clause[bound] instanceof Date ? (clause[bound] as Date) : null;
  }

  protected booleanKeyOf(clause: FilterClause, bound: 'value' | 'upperValue'): string | null {
    const value = clause[bound];
    return value === true ? 'true' : value === false ? 'false' : null;
  }

  protected booleanOptions(): SelectOption<string>[] {
    return [
      { key: 'true', value: this.labelOf('yes') },
      { key: 'false', value: this.labelOf('no') },
    ];
  }

  protected setValue(clause: FilterClause, bound: 'value' | 'upperValue', value: unknown): void {
    clause[bound] = value;
    this.touch();
  }

  protected setBooleanValue(clause: FilterClause, bound: 'value' | 'upperValue', key: string | null): void {
    this.setValue(clause, bound, key === 'true');
  }

  /** Emits the cleaned draft. Incomplete clauses stay in the draft for the next edit. */
  protected apply(): void {
    const cleaned = SardanapalFilterNormalizer.clean(this.draft());
    this.lastEmitted = cleaned;
    this.filterChange.emit(cleaned);
  }

  protected clear(): void {
    this.draft.set(FilterGroupFactory.create());
    this.lastEmitted = null;
    this.filterChange.emit(null);
  }

  /** Re-roots the draft so a mutation made inside an event handler always re-renders. */
  private touch(): void {
    this.draft.set({ ...this.draft() });
  }
}
