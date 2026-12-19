import type { FilterClause, FilterGroup } from './filter';
import { SardanapalFilterOperators } from './filter-operators';

/**
 * Prepares a filter tree for the wire. Core's `FilterExpressionBuilder`
 * throws on a clause without a `field`, a `Between` without both bounds, an
 * `In` without values, or a string operator with a missing keyword, so an
 * unfinished clause is dropped instead of failing the whole request.
 */
export class SardanapalFilterNormalizer {
  private constructor() {}

  /**
   * A copy of `group` without incomplete clauses and empty groups, or `null`
   * when nothing usable is left. `logic` and `negate` are kept as given.
   */
  static clean(group: FilterGroup | null | undefined): FilterGroup | null {
    return SardanapalFilterNormalizer.cleanGroup(group);
  }

  /** Mirrors `FilterGroupVM.IsEmpty` on the cleaned shape: no clauses and no groups. */
  static isEmpty(group: FilterGroup | null | undefined): boolean {
    if (!group) {
      return true;
    }
    return (
      (group.clauses === null || group.clauses === undefined || group.clauses.length === 0) &&
      (group.groups === null || group.groups === undefined || group.groups.length === 0)
    );
  }

  /** A deep copy, so editing a draft never mutates the applied filter. */
  static clone(group: FilterGroup | null | undefined): FilterGroup | null {
    if (!group) {
      return null;
    }
    const copy: FilterGroup = { logic: group.logic, negate: group.negate };
    if (group.clauses) {
      copy.clauses = group.clauses.map((clause) => ({
        ...clause,
        value: Array.isArray(clause.value) ? [...clause.value] : clause.value,
        upperValue: Array.isArray(clause.upperValue) ? [...clause.upperValue] : clause.upperValue,
      }));
    }
    if (group.groups) {
      copy.groups = group.groups
        .map((subGroup) => SardanapalFilterNormalizer.clone(subGroup))
        .filter((subGroup): subGroup is FilterGroup => subGroup !== null);
    }
    return copy;
  }

  private static cleanGroup(group: FilterGroup | null | undefined): FilterGroup | null {
    if (!group) {
      return null;
    }

    const clauses = (group.clauses ?? [])
      .filter((clause) => SardanapalFilterNormalizer.isComplete(clause))
      .map((clause) => SardanapalFilterNormalizer.cleanClause(clause));

    const groups = (group.groups ?? [])
      .map((subGroup) => SardanapalFilterNormalizer.cleanGroup(subGroup))
      .filter((subGroup): subGroup is FilterGroup => subGroup !== null);

    if (clauses.length === 0 && groups.length === 0) {
      return null;
    }

    return {
      logic: group.logic,
      negate: group.negate,
      clauses,
      groups,
    };
  }

  private static isComplete(clause: FilterClause): boolean {
    if (!clause.field || !clause.field.trim()) {
      return false;
    }
    if (!SardanapalFilterOperators.needsValue(clause.operator)) {
      return true;
    }
    if (SardanapalFilterOperators.isList(clause.operator)) {
      return Array.isArray(clause.value) && clause.value.length > 0;
    }
    if (SardanapalFilterOperators.needsUpperValue(clause.operator)) {
      return SardanapalFilterNormalizer.hasValue(clause.value) && SardanapalFilterNormalizer.hasValue(clause.upperValue);
    }
    return SardanapalFilterNormalizer.hasValue(clause.value);
  }

  private static hasValue(value: unknown): boolean {
    return value !== null && value !== undefined && value !== '';
  }

  private static cleanClause(clause: FilterClause): FilterClause {
    const cleaned: FilterClause = {
      field: clause.field,
      operator: clause.operator,
      value: clause.value,
    };
    if (SardanapalFilterOperators.needsUpperValue(clause.operator)) {
      cleaned.upperValue = clause.upperValue;
    }
    return cleaned;
  }
}
