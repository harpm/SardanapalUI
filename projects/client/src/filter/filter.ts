/** Operators `FilterExpressionBuilder` applies to a `[Filterable]` property. */
export enum FilterOperator {
  Equals = 0,
  NotEquals = 1,
  Contains = 2,
  NotContains = 3,
  StartsWith = 4,
  EndsWith = 5,
  GreaterThan = 6,
  GreaterThanOrEqual = 7,
  LessThan = 8,
  LessThanOrEqual = 9,
  Between = 10,
  In = 11,
  IsEmpty = 12,
  IsNotEmpty = 13,
}

/** How a group combines its clauses and sub-groups. */
export enum FilterLogic {
  And = 0,
  Or = 1,
}

/**
 * Mirrors `FilterClauseVM` from Core: one condition on one field.
 * `value` is the lower bound of a `Between` and the list of an `In`.
 */
export interface FilterClause {
  /** Entity property name. Matched case-sensitively against a `[Filterable]` property. */
  field?: string;
  operator: FilterOperator;
  value?: unknown;
  upperValue?: unknown;
}

/** Mirrors `FilterGroupVM` from Core: clauses and nested groups under one logic. */
export interface FilterGroup {
  logic: FilterLogic;
  negate: boolean;
  clauses?: FilterClause[] | null;
  groups?: FilterGroup[] | null;
}

/**
 * Builds the filter tree without touching object literals with missing
 * `logic` and `operator` defaults in calling code.
 */
export class FilterGroupFactory {
  private constructor() {}

  /** An empty `And` group, not negated. */
  static create(): FilterGroup {
    return { logic: FilterLogic.And, negate: false };
  }

  /** An `Equals` clause with no field and no value yet. */
  static createClause(): FilterClause {
    return { operator: FilterOperator.Equals };
  }
}
