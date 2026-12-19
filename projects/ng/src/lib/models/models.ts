import type { EntityKey, FilterFieldType, FilterOperator, SelectOption } from '@harpm/sardanapal-client';
import type { SardanapalDictionarySource } from '../controls/sources';
import type { SardanapalAlign } from '../types/types';

/** Fields the login card edits through two-way binding. */
export class SardanapalLoginModel {
  username = '';
  password = '';
  email = '';
  phone = '';
  code = '';
  rememberMe = false;
}

/** English defaults; a host replaces any key to localize the card. */
export interface SardanapalLoginLabels {
  username?: string;
  password?: string;
  email?: string;
  phone?: string;
  code?: string;
  rememberMe?: string;
  signIn?: string;
  sendCode?: string;
  passwordTab?: string;
  emailTab?: string;
  phoneTab?: string;
}

/** English defaults; a host replaces any key to localize the form. */
export interface SardanapalChangePasswordLabels {
  username?: string;
  oldPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
  submit?: string;
}

/** Fields the change-password form edits through two-way binding. */
export class SardanapalChangePasswordModel {
  username = '';
  oldPassword = '';
  newPassword = '';
  confirmPassword = '';
}

/** English defaults; a host replaces any key to localize the unauthorized page. */
export interface SardanapalUnauthorizedLabels {
  title?: string;
  message?: string;
}

/** English defaults; a host replaces any key to localize the not-found page. */
export interface SardanapalNotFoundLabels {
  title?: string;
  message?: string;
}

/** One column of `s-grid`. */
export interface SardanapalGridColumn<TItem = unknown> {
  /** Property of the row. A dotted path such as `customer.name` reads nested values. Also sent as `sortId`. */
  field: string;
  title: string;
  /** Lets the user sort by this column. The host sorts by the `field` name. */
  sortable?: boolean;
  /** Any CSS width, for example `120px`. */
  width?: string;
  align?: SardanapalAlign;
  /** Turns the cell value into text. Without it, `null` is empty, dates use the local format, and everything else is `String(value)`. */
  format?: (value: unknown, row: TItem) => string;
}

/** English defaults; a host replaces any key to localize the grid pager. */
export interface SardanapalGridLabels {
  /** The suffix after the page size in the size options, as in `10 / page`. */
  perPage?: string;
  /** Title of the previous-page button. */
  previousPage?: string;
  /** Title of the next-page button. */
  nextPage?: string;
}

/**
 * One field `s-advance-filter` offers. `field` is the entity property name and
 * must match a `[Filterable]` property case-sensitively, so the host passes it
 * exactly as the entity declares it.
 */
export interface SardanapalFilterField<TKey extends EntityKey = EntityKey> {
  /** Entity property name, sent as `field` with no case conversion. */
  field: string;
  title: string;
  /** Drives the value editor and the operators offered. */
  type: FilterFieldType;
  /** Lets Number and Date fields use the IsEmpty and IsNotEmpty operators. */
  nullable?: boolean;
  /** Static option list for a Select field. */
  options?: ReadonlyArray<SelectOption<TKey>>;
  /** Panel client that loads a Select field's options. */
  dictionary?: SardanapalDictionarySource | null;
  /** Sent as `fields` when the dictionary loads. */
  dictionaryFields?: Record<string, unknown> | null;
  /** Shows the time next to the date in a Date field. */
  showTime?: boolean;
  /** Digits after the point in a Number field. */
  precision?: number;
}

/** English defaults; a host replaces any key to localize the filter. */
export interface SardanapalAdvanceFilterLabels {
  and?: string;
  or?: string;
  not?: string;
  addCondition?: string;
  addGroup?: string;
  remove?: string;
  search?: string;
  clear?: string;
  /** The word between the two Between bounds. */
  betweenAnd?: string;
  field?: string;
  operator?: string;
  value?: string;
  yes?: string;
  no?: string;
  /** Shown in the operator list while no field is picked, so it has no operators yet. */
  noOperators?: string;
  /** Operator names keyed by `FilterOperator`. */
  operators?: Partial<Record<FilterOperator, string>>;
}
