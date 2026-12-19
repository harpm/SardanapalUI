import { describe, expect, it } from 'vitest';
import {
  FilterGroupFactory,
  FilterLogic,
  FilterOperator,
  FilterFieldType,
  SardanapalFilterNormalizer,
  SardanapalFilterOperators,
} from '../index';

describe('filter operators', () => {
  it('offers the string operators for text fields', () => {
    expect(SardanapalFilterOperators.forType(FilterFieldType.Text)).toEqual([
      FilterOperator.Equals,
      FilterOperator.NotEquals,
      FilterOperator.Contains,
      FilterOperator.NotContains,
      FilterOperator.StartsWith,
      FilterOperator.EndsWith,
      FilterOperator.IsEmpty,
      FilterOperator.IsNotEmpty,
    ]);
  });

  it('offers comparisons and Between for numbers and dates', () => {
    const expected = [
      FilterOperator.Equals,
      FilterOperator.NotEquals,
      FilterOperator.GreaterThan,
      FilterOperator.GreaterThanOrEqual,
      FilterOperator.LessThan,
      FilterOperator.LessThanOrEqual,
      FilterOperator.Between,
    ];
    expect(SardanapalFilterOperators.forType(FilterFieldType.Number)).toEqual(expected);
    expect(SardanapalFilterOperators.forType(FilterFieldType.Date)).toEqual(expected);
  });

  it('adds the empty operators to numbers and dates only when the field is nullable', () => {
    const withEmpty = SardanapalFilterOperators.forType(FilterFieldType.Number, true);

    expect(withEmpty).toContain(FilterOperator.IsEmpty);
    expect(withEmpty).toContain(FilterOperator.IsNotEmpty);
    expect(SardanapalFilterOperators.forType(FilterFieldType.Number, false)).not.toContain(FilterOperator.IsEmpty);
  });

  it('offers equality only for booleans and equality plus In for selects', () => {
    expect(SardanapalFilterOperators.forType(FilterFieldType.Boolean)).toEqual([
      FilterOperator.Equals,
      FilterOperator.NotEquals,
    ]);
    expect(SardanapalFilterOperators.forType(FilterFieldType.Select)).toContain(FilterOperator.In);
    expect(SardanapalFilterOperators.forType(FilterFieldType.Select)).not.toContain(FilterOperator.Contains);
  });

  it('knows which operators take a value, an upper value, or a list', () => {
    expect(SardanapalFilterOperators.needsValue(FilterOperator.IsEmpty)).toBe(false);
    expect(SardanapalFilterOperators.needsValue(FilterOperator.IsNotEmpty)).toBe(false);
    expect(SardanapalFilterOperators.needsValue(FilterOperator.Equals)).toBe(true);
    expect(SardanapalFilterOperators.needsUpperValue(FilterOperator.Between)).toBe(true);
    expect(SardanapalFilterOperators.needsUpperValue(FilterOperator.Equals)).toBe(false);
    expect(SardanapalFilterOperators.isList(FilterOperator.In)).toBe(true);
    expect(SardanapalFilterOperators.isList(FilterOperator.Equals)).toBe(false);
    expect(SardanapalFilterOperators.isStringOperator(FilterOperator.Contains)).toBe(true);
    expect(SardanapalFilterOperators.isStringOperator(FilterOperator.Equals)).toBe(false);
  });
});

describe('filter normalizer', () => {
  it('creates an empty and-group and an equals clause', () => {
    expect(FilterGroupFactory.create()).toEqual({ logic: FilterLogic.And, negate: false });
    expect(FilterGroupFactory.createClause()).toEqual({ operator: FilterOperator.Equals });
  });

  it('mirrors FilterGroupVM.IsEmpty', () => {
    expect(SardanapalFilterNormalizer.isEmpty(null)).toBe(true);
    expect(SardanapalFilterNormalizer.isEmpty(FilterGroupFactory.create())).toBe(true);
    expect(SardanapalFilterNormalizer.isEmpty({ logic: FilterLogic.And, negate: false, clauses: [] })).toBe(true);
    expect(
      SardanapalFilterNormalizer.isEmpty({
        logic: FilterLogic.And,
        negate: false,
        clauses: [{ field: 'name', operator: FilterOperator.Contains, value: 'a' }],
      }),
    ).toBe(false);
  });

  it('cleans null and empty groups to null', () => {
    expect(SardanapalFilterNormalizer.clean(null)).toBeNull();
    expect(SardanapalFilterNormalizer.clean(undefined)).toBeNull();
    expect(SardanapalFilterNormalizer.clean(FilterGroupFactory.create())).toBeNull();
    expect(
      SardanapalFilterNormalizer.clean({ logic: FilterLogic.And, negate: true, clauses: [], groups: [] }),
    ).toBeNull();
  });

  it('drops incomplete clauses and keeps complete ones', () => {
    const group = {
      logic: FilterLogic.Or,
      negate: false,
      clauses: [
        { field: 'name', operator: FilterOperator.Contains, value: 'ali' },
        { field: ' ', operator: FilterOperator.Contains, value: 'x' },
        { field: 'name', operator: FilterOperator.Contains },
        { field: 'price', operator: FilterOperator.Equals, value: 0 },
        { field: 'price', operator: FilterOperator.Between, value: 10, upperValue: 20 },
        { field: 'price', operator: FilterOperator.Between, value: 10 },
        { field: 'id', operator: FilterOperator.In, value: [1, 2] },
        { field: 'id', operator: FilterOperator.In, value: [] },
        { field: 'id', operator: FilterOperator.In },
        { field: 'note', operator: FilterOperator.IsEmpty },
      ],
    };

    const cleaned = SardanapalFilterNormalizer.clean(group)!;

    expect(cleaned.logic).toBe(FilterLogic.Or);
    expect(cleaned.clauses).toEqual([
      { field: 'name', operator: FilterOperator.Contains, value: 'ali' },
      { field: 'price', operator: FilterOperator.Equals, value: 0 },
      { field: 'price', operator: FilterOperator.Between, value: 10, upperValue: 20 },
      { field: 'id', operator: FilterOperator.In, value: [1, 2] },
      { field: 'note', operator: FilterOperator.IsEmpty, value: undefined },
    ]);
  });

  it('drops empty sub-groups and keeps the rest', () => {
    const group = {
      logic: FilterLogic.And,
      negate: false,
      clauses: [{ field: 'name', operator: FilterOperator.Equals, value: 'a' }],
      groups: [
        FilterGroupFactory.create(),
        { logic: FilterLogic.Or, negate: true, clauses: [{ field: 'age', operator: FilterOperator.GreaterThan, value: 30 }] },
        { logic: FilterLogic.And, negate: false, clauses: [{ field: 'x', operator: FilterOperator.Equals }] },
      ],
    };

    const cleaned = SardanapalFilterNormalizer.clean(group)!;

    expect(cleaned.groups).toEqual([
      {
        logic: FilterLogic.Or,
        negate: true,
        clauses: [{ field: 'age', operator: FilterOperator.GreaterThan, value: 30 }],
        groups: [],
      },
    ]);
  });

  it('cleans to null when every clause and group is incomplete', () => {
    const group = {
      logic: FilterLogic.And,
      negate: false,
      groups: [{ logic: FilterLogic.And, negate: false, clauses: [{ field: 'x', operator: FilterOperator.Equals }] }],
    };

    expect(SardanapalFilterNormalizer.clean(group)).toBeNull();
  });

  it('clones deeply so editing a draft cannot touch the applied filter', () => {
    const group = {
      logic: FilterLogic.And,
      negate: false,
      clauses: [{ field: 'name', operator: FilterOperator.Equals, value: 'a' }],
      groups: [{ logic: FilterLogic.Or, negate: false, clauses: [{ field: 'age', operator: FilterOperator.Equals, value: 1 }] }],
    };

    const copy = SardanapalFilterNormalizer.clone(group)!;

    expect(copy).not.toBe(group);
    expect(copy).toEqual(group);
    copy.clauses![0].value = 'changed';
    copy.groups![0].clauses![0].value = 99;
    expect(group.clauses![0].value).toBe('a');
    expect(group.groups![0].clauses![0].value).toBe(1);
    expect(SardanapalFilterNormalizer.clone(null)).toBeNull();
  });
});
