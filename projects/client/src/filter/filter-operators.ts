import { FilterOperator } from './filter';

/** The kind of value a filterable field holds. Drives which operators apply. */
export enum FilterFieldType {
  Text = 'text',
  Number = 'number',
  Date = 'date',
  Boolean = 'boolean',
  /** A key into a dictionary or a fixed option list. */
  Select = 'select',
}

/**
 * Which operators `FilterExpressionBuilder` can apply to which field type,
 * in one place so every control offers the same set. `FilterOperator` values
 * that a type cannot take would throw `FilterExpressionException` on the host.
 */
export class SardanapalFilterOperators {
  private constructor() {}

  /** The operators a field of `type` accepts. `nullable` widens Number and Date. */
  static forType(type: FilterFieldType, nullable = false): FilterOperator[] {
    const text = [
      FilterOperator.Equals,
      FilterOperator.NotEquals,
      FilterOperator.Contains,
      FilterOperator.NotContains,
      FilterOperator.StartsWith,
      FilterOperator.EndsWith,
      FilterOperator.IsEmpty,
      FilterOperator.IsNotEmpty,
    ];
    switch (type) {
      case FilterFieldType.Text:
        return text;
      case FilterFieldType.Number:
      case FilterFieldType.Date:
        return [
          FilterOperator.Equals,
          FilterOperator.NotEquals,
          FilterOperator.GreaterThan,
          FilterOperator.GreaterThanOrEqual,
          FilterOperator.LessThan,
          FilterOperator.LessThanOrEqual,
          FilterOperator.Between,
          ...(nullable ? [FilterOperator.IsEmpty, FilterOperator.IsNotEmpty] : []),
        ];
      case FilterFieldType.Boolean:
        return [FilterOperator.Equals, FilterOperator.NotEquals];
      case FilterFieldType.Select:
        return [
          FilterOperator.Equals,
          FilterOperator.NotEquals,
          FilterOperator.IsEmpty,
          FilterOperator.IsNotEmpty,
          FilterOperator.In,
        ];
      default:
        return [FilterOperator.Equals, FilterOperator.NotEquals];
    }
  }

  /** True when the operator takes no `value` at all. */
  static needsValue(operator: FilterOperator): boolean {
    return operator !== FilterOperator.IsEmpty && operator !== FilterOperator.IsNotEmpty;
  }

  /** True when the operator also reads `upperValue`. */
  static needsUpperValue(operator: FilterOperator): boolean {
    return operator === FilterOperator.Between;
  }

  /** True when `value` is a list of keys rather than one key. */
  static isList(operator: FilterOperator): boolean {
    return operator === FilterOperator.In;
  }

  /** True when the operator compares strings character by character. */
  static isStringOperator(operator: FilterOperator): boolean {
    return (
      operator === FilterOperator.Contains ||
      operator === FilterOperator.NotContains ||
      operator === FilterOperator.StartsWith ||
      operator === FilterOperator.EndsWith
    );
  }
}
