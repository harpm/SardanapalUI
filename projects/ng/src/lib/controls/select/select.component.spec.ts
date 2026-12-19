import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import type { SelectOption } from '@harpm/sardanapal-client';
import { NzOptionComponent, NzSelectComponent } from 'ng-zorro-antd/select';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SardanapalSelectComponent, type SardanapalDictionarySource } from '../../../public-api';
import { ControlTestKit } from '../test-kit';

type DictionaryCall = {
  fields: Record<string, unknown> | null;
  dynamicField: string;
  pageIndex: number;
  pageSize: number;
};

@Component({
  imports: [SardanapalSelectComponent, ReactiveFormsModule],
  template: `
    <s-select
      [formControl]="control"
      [options]="options"
      [dictionary]="dictionary()"
      [dictionaryFields]="fields()"
      [dictionaryPageSize]="pageSize"
      [selectedOptions]="selectedOptions()"
      [multiple]="multiple"
    />
  `,
})
class SelectHostComponent {
  readonly control = new FormControl<number | number[] | null>(null);
  options: SelectOption<number>[] = [
    { key: 1, value: 'One' },
    { key: 2, value: 'Two' },
  ];
  multiple = false;
  pageSize = 25;
  readonly selectedOptions = signal<SelectOption<number>[]>([]);
  readonly dictionary = signal<SardanapalDictionarySource | null>(null);
  readonly fields = signal<Record<string, unknown> | null>(null);
}

class SelectTestKit {
  static readonly cities: SelectOption<number>[] = [
    { key: 10, value: 'Tehran' },
    { key: 11, value: 'Shiraz' },
  ];

  /**
   * A dictionary double. `titles` decides what `$resolveTitle` answers for a
   * key; without it every key fails to resolve, so no label appears.
   */
  static dictionary(
    respond: (call: DictionaryCall) => ReturnType<SardanapalDictionarySource['$getDictionary']>,
    titles?: (key: number) => ReturnType<SardanapalDictionarySource['$resolveTitle']>,
  ) {
    return {
      $getDictionary: vi.fn((call: DictionaryCall) => respond(call)),
      $resolveTitle: vi.fn((key: number) => (titles ? titles(key) : of(ControlTestKit.failed('no title')))),
    };
  }

  static readonly provinces: SelectOption<number>[] = [
    { key: 1, value: 'Tehran' },
    { key: 2, value: 'Fars' },
    { key: 3, value: 'Gilan' },
    { key: 4, value: 'Yazd' },
  ];

  static answering(
    list: SelectOption<number>[],
    titles?: (key: number) => ReturnType<SardanapalDictionarySource['$resolveTitle']>,
  ) {
    return SelectTestKit.dictionary(() => of(ControlTestKit.page(list)) as never, titles);
  }

  /** Serves `rows` a page at a time; `withTotal` false sends `totalCount` 0, as a host that does not count. */
  static paged(rows: SelectOption<number>[], withTotal: boolean) {
    return SelectTestKit.dictionary((call) => {
      const start = call.pageIndex * call.pageSize;
      const page = rows.slice(start, start + call.pageSize);
      return of(ControlTestKit.page(page, withTotal ? rows.length : 0)) as never;
    });
  }

  static async renderPaged(dictionary: object): Promise<ComponentFixture<SelectHostComponent>> {
    const fixture = TestBed.createComponent(SelectHostComponent);
    fixture.componentInstance.pageSize = 2;
    fixture.componentInstance.dictionary.set(dictionary as never);
    await SelectTestKit.settle(fixture);
    return fixture;
  }

  static async scrollToBottom(fixture: ComponentFixture<unknown>): Promise<void> {
    SelectTestKit.select(fixture).triggerEventHandler('nzScrollToBottom', undefined);
    await SelectTestKit.settle(fixture);
  }

  static async render(): Promise<ComponentFixture<SelectHostComponent>> {
    const fixture = TestBed.createComponent(SelectHostComponent);
    await SelectTestKit.settle(fixture);
    return fixture;
  }

  static async settle(fixture: ComponentFixture<unknown>): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  static labels(fixture: ComponentFixture<unknown>): string[] {
    const select: NzSelectComponent = SelectTestKit.select(fixture).componentInstance;
    return select.listOfNzOptionComponent.map((option: NzOptionComponent) => String(option.nzLabel));
  }

  /** Labels the dropdown offers; hidden options only label the selection. */
  static offered(fixture: ComponentFixture<unknown>): string[] {
    const select: NzSelectComponent = SelectTestKit.select(fixture).componentInstance;
    return select.listOfNzOptionComponent
      .filter((option: NzOptionComponent) => !option.nzHide)
      .map((option: NzOptionComponent) => String(option.nzLabel));
  }

  static selectionText(fixture: ComponentFixture<unknown>): string | undefined {
    return fixture.nativeElement.querySelector('.ant-select-selection-item')?.textContent?.trim();
  }

  static async search(fixture: ComponentFixture<unknown>, text: string): Promise<void> {
    vi.useFakeTimers();
    SelectTestKit.select(fixture).triggerEventHandler('nzOnSearch', text);
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    await SelectTestKit.settle(fixture);
  }

  static select(fixture: ComponentFixture<unknown>) {
    return fixture.debugElement.query(By.directive(NzSelectComponent));
  }
}

describe('s-select', () => {
  beforeEach(() => ControlTestKit.installBrowserStubs());
  afterEach(() => vi.useRealTimers());

  it('lists the static options by their value', async () => {
    const fixture = await SelectTestKit.render();

    expect(SelectTestKit.labels(fixture)).toEqual(['One', 'Two']);
  });

  it('shows a meaningful empty-list message instead of ng-zorro\'s Chinese default', async () => {
    const fixture = await SelectTestKit.render();

    expect((SelectTestKit.select(fixture).componentInstance as NzSelectComponent).nzNotFoundContent).toBe(
      'No data',
    );
  });

  it('sends the chosen key to the form control and marks it touched', async () => {
    const fixture = await SelectTestKit.render();
    const select = SelectTestKit.select(fixture);

    select.triggerEventHandler('ngModelChange', 2);
    select.triggerEventHandler('nzBlur', undefined);

    expect(fixture.componentInstance.control.value).toBe(2);
    expect(fixture.componentInstance.control.dirty).toBe(true);
    expect(fixture.componentInstance.control.touched).toBe(true);
  });

  it('sends an array of keys with multiple', async () => {
    const fixture = TestBed.createComponent(SelectHostComponent);
    fixture.componentInstance.multiple = true;
    await SelectTestKit.settle(fixture);

    SelectTestKit.select(fixture).triggerEventHandler('ngModelChange', [1, 2]);

    expect(fixture.componentInstance.control.value).toEqual([1, 2]);
    expect(SelectTestKit.select(fixture).componentInstance.nzMode).toBe('multiple');
  });

  it('shows a value set from code in the select', async () => {
    const fixture = await SelectTestKit.render();

    fixture.componentInstance.control.setValue(1);
    await SelectTestKit.settle(fixture);

    expect(fixture.nativeElement.querySelector('.ant-select-selection-item')?.textContent).toBe('One');
  });

  it('loads the dictionary once and ignores the static options', async () => {
    const dictionary = SelectTestKit.answering(SelectTestKit.cities);
    const fixture = TestBed.createComponent(SelectHostComponent);
    fixture.componentInstance.dictionary.set(dictionary as never);
    fixture.componentInstance.fields.set({ province: 'Fars' });
    await SelectTestKit.settle(fixture);

    expect(dictionary.$getDictionary).toHaveBeenCalledTimes(1);
    expect(dictionary.$getDictionary).toHaveBeenCalledWith({
      fields: { province: 'Fars' },
      dynamicField: '',
      pageIndex: 0,
      pageSize: 25,
    });
    expect(SelectTestKit.labels(fixture)).toEqual(['Tehran', 'Shiraz']);
  });

  it('loads again when the dictionary fields change', async () => {
    const dictionary = SelectTestKit.answering(SelectTestKit.cities);
    const fixture = TestBed.createComponent(SelectHostComponent);
    fixture.componentInstance.dictionary.set(dictionary as never);
    await SelectTestKit.settle(fixture);

    fixture.componentInstance.fields.set({ province: 'Tehran' });
    await SelectTestKit.settle(fixture);

    expect(dictionary.$getDictionary).toHaveBeenCalledTimes(2);
    expect(dictionary.$getDictionary).toHaveBeenLastCalledWith({
      fields: { province: 'Tehran' },
      dynamicField: '',
      pageIndex: 0,
      pageSize: 25,
    });
  });

  it('searches on the host after a pause, sending only the last text as dynamicField', async () => {
    const dictionary = SelectTestKit.answering(SelectTestKit.cities);
    const fixture = TestBed.createComponent(SelectHostComponent);
    fixture.componentInstance.dictionary.set(dictionary as never);
    fixture.componentInstance.fields.set({ province: 'Fars' });
    await SelectTestKit.settle(fixture);
    expect(dictionary.$getDictionary).toHaveBeenLastCalledWith({
      fields: { province: 'Fars' },
      dynamicField: '',
      pageIndex: 0,
      pageSize: 25,
    });

    const select = SelectTestKit.select(fixture);
    vi.useFakeTimers();
    select.triggerEventHandler('nzOnSearch', 'sh');
    vi.advanceTimersByTime(100);
    select.triggerEventHandler('nzOnSearch', ' shi ');
    vi.advanceTimersByTime(300);

    expect(dictionary.$getDictionary).toHaveBeenCalledTimes(2);
    expect(dictionary.$getDictionary).toHaveBeenLastCalledWith({
      fields: { province: 'Fars' },
      dynamicField: 'shi',
      pageIndex: 0,
      pageSize: 25,
    });
  });

  it('does not call the host when the user types over static options', async () => {
    const dictionary = SelectTestKit.answering(SelectTestKit.cities);
    const fixture = await SelectTestKit.render();
    vi.useFakeTimers();

    SelectTestKit.select(fixture).triggerEventHandler('nzOnSearch', 'teh');
    vi.advanceTimersByTime(1000);

    expect(dictionary.$getDictionary).not.toHaveBeenCalled();
  });

  it('leaves the list empty for a failure envelope', async () => {
    const dictionary = SelectTestKit.dictionary(() => of(ControlTestKit.failed('no')) as never);
    const fixture = TestBed.createComponent(SelectHostComponent);
    fixture.componentInstance.dictionary.set(dictionary as never);
    await SelectTestKit.settle(fixture);

    expect(SelectTestKit.labels(fixture)).toEqual([]);
  });

  it('leaves the list empty when the request fails, and loads again later', async () => {
    let fail = true;
    const dictionary = SelectTestKit.dictionary(() =>
      fail ? throwError(() => new Error('down')) : (of(ControlTestKit.page(SelectTestKit.cities)) as never),
    );
    const fixture = TestBed.createComponent(SelectHostComponent);
    fixture.componentInstance.dictionary.set(dictionary as never);
    await SelectTestKit.settle(fixture);
    expect(SelectTestKit.labels(fixture)).toEqual([]);

    fail = false;
    fixture.componentInstance.fields.set({ retry: true });
    await SelectTestKit.settle(fixture);

    expect(SelectTestKit.labels(fixture)).toEqual(['Tehran', 'Shiraz']);
  });

  it('loads and appends the next page when the list is scrolled to the bottom', async () => {
    const dictionary = SelectTestKit.paged(SelectTestKit.provinces, true);
    const fixture = await SelectTestKit.renderPaged(dictionary);
    expect(SelectTestKit.labels(fixture)).toEqual(['Tehran', 'Fars']);

    await SelectTestKit.scrollToBottom(fixture);

    expect(dictionary.$getDictionary).toHaveBeenLastCalledWith({
      fields: null,
      dynamicField: '',
      pageIndex: 1,
      pageSize: 2,
    });
    expect(SelectTestKit.labels(fixture)).toEqual(['Tehran', 'Fars', 'Gilan', 'Yazd']);
  });

  it('stops loading once the host totalCount is reached', async () => {
    const dictionary = SelectTestKit.paged(SelectTestKit.provinces, true);
    const fixture = await SelectTestKit.renderPaged(dictionary);

    await SelectTestKit.scrollToBottom(fixture);
    await SelectTestKit.scrollToBottom(fixture);

    expect(dictionary.$getDictionary).toHaveBeenCalledTimes(2);
  });

  it('stops on a short page when the host sends no totalCount', async () => {
    const dictionary = SelectTestKit.paged(SelectTestKit.provinces.slice(0, 3), false);
    const fixture = await SelectTestKit.renderPaged(dictionary);

    await SelectTestKit.scrollToBottom(fixture);
    expect(SelectTestKit.labels(fixture)).toEqual(['Tehran', 'Fars', 'Gilan']);
    await SelectTestKit.scrollToBottom(fixture);

    expect(dictionary.$getDictionary).toHaveBeenCalledTimes(2);
  });

  it('keeps the typed text for the next page and starts over on a new search', async () => {
    const dictionary = SelectTestKit.paged(SelectTestKit.provinces, true);
    const fixture = await SelectTestKit.renderPaged(dictionary);
    const select = SelectTestKit.select(fixture);

    vi.useFakeTimers();
    select.triggerEventHandler('nzOnSearch', 'a');
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    await SelectTestKit.settle(fixture);
    await SelectTestKit.scrollToBottom(fixture);

    expect(dictionary.$getDictionary).toHaveBeenLastCalledWith(
      expect.objectContaining({ dynamicField: 'a', pageIndex: 1 }),
    );

    vi.useFakeTimers();
    select.triggerEventHandler('nzOnSearch', 'ab');
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    await SelectTestKit.settle(fixture);

    expect(dictionary.$getDictionary).toHaveBeenLastCalledWith(
      expect.objectContaining({ dynamicField: 'ab', pageIndex: 0 }),
    );
    expect(SelectTestKit.labels(fixture)).toEqual(['Tehran', 'Fars']);
  });

  it('keeps the loaded rows when a later page fails, and tries again on the next scroll', async () => {
    let fail = false;
    const pages = SelectTestKit.paged(SelectTestKit.provinces, true);
    const dictionary = SelectTestKit.dictionary((call) =>
      fail ? throwError(() => new Error('down')) : pages.$getDictionary(call),
    );
    const fixture = await SelectTestKit.renderPaged(dictionary);

    fail = true;
    await SelectTestKit.scrollToBottom(fixture);
    expect(SelectTestKit.labels(fixture)).toEqual(['Tehran', 'Fars']);

    fail = false;
    await SelectTestKit.scrollToBottom(fixture);

    expect(dictionary.$getDictionary).toHaveBeenLastCalledWith(expect.objectContaining({ pageIndex: 1 }));
    expect(SelectTestKit.labels(fixture)).toEqual(['Tehran', 'Fars', 'Gilan', 'Yazd']);
  });

  it('keeps the label of a picked key after a search drops its row', async () => {
    const dictionary = SelectTestKit.dictionary((call) =>
      of(ControlTestKit.page(call.dynamicField ? SelectTestKit.cities : SelectTestKit.provinces)) as never,
    );
    const fixture = await SelectTestKit.renderPaged(dictionary);
    SelectTestKit.select(fixture).triggerEventHandler('ngModelChange', 2);
    await SelectTestKit.settle(fixture);

    await SelectTestKit.search(fixture, 'sh');

    expect(fixture.componentInstance.control.value).toBe(2);
    expect(SelectTestKit.selectionText(fixture)).toBe('Fars');
    expect(SelectTestKit.offered(fixture)).toEqual(['Tehran', 'Shiraz']);
  });

  it('keeps the label of a value set from code once a loaded page has shown it', async () => {
    const dictionary = SelectTestKit.dictionary((call) =>
      of(ControlTestKit.page(call.dynamicField ? SelectTestKit.cities : SelectTestKit.provinces)) as never,
    );
    const fixture = await SelectTestKit.renderPaged(dictionary);
    fixture.componentInstance.control.setValue(1);
    await SelectTestKit.settle(fixture);

    await SelectTestKit.search(fixture, 'x');

    expect(SelectTestKit.selectionText(fixture)).toBe('Tehran');
  });

  it('labels a saved value the list never loaded from selectedOptions', async () => {
    const dictionary = SelectTestKit.answering(SelectTestKit.cities);
    const fixture = TestBed.createComponent(SelectHostComponent);
    fixture.componentInstance.selectedOptions.set([{ key: 99, value: 'Kish' }]);
    fixture.componentInstance.control.setValue(99);
    fixture.componentInstance.dictionary.set(dictionary as never);
    await SelectTestKit.settle(fixture);

    expect(SelectTestKit.selectionText(fixture)).toBe('Kish');
    expect(SelectTestKit.offered(fixture)).toEqual(['Tehran', 'Shiraz']);
  });

  it('resolves the title of a saved value the list never loaded', async () => {
    const dictionary = SelectTestKit.answering(SelectTestKit.cities, (key) =>
      of(ControlTestKit.ok(`City ${key}`)),
    );
    const fixture = TestBed.createComponent(SelectHostComponent);
    fixture.componentInstance.control.setValue(99);
    fixture.componentInstance.dictionary.set(dictionary as never);
    await SelectTestKit.settle(fixture);

    expect(dictionary.$resolveTitle).toHaveBeenCalledTimes(1);
    expect(dictionary.$resolveTitle).toHaveBeenCalledWith(99);
    expect(SelectTestKit.selectionText(fixture)).toBe('City 99');
    expect(SelectTestKit.offered(fixture)).toEqual(['Tehran', 'Shiraz']);
  });

  it('asks the host once per key, even after the key is deselected and picked again', async () => {
    const dictionary = SelectTestKit.answering(SelectTestKit.cities, (key) =>
      of(ControlTestKit.ok(`City ${key}`)),
    );
    const fixture = TestBed.createComponent(SelectHostComponent);
    fixture.componentInstance.dictionary.set(dictionary as never);
    await SelectTestKit.settle(fixture);
    fixture.componentInstance.control.setValue(99);
    await SelectTestKit.settle(fixture);
    fixture.componentInstance.control.setValue(null);
    await SelectTestKit.settle(fixture);
    fixture.componentInstance.control.setValue(99);
    await SelectTestKit.settle(fixture);

    expect(dictionary.$resolveTitle).toHaveBeenCalledTimes(1);
    expect(SelectTestKit.selectionText(fixture)).toBe('City 99');
  });

  it('keeps a resolved title after a search drops the row', async () => {
    const dictionary = SelectTestKit.answering(SelectTestKit.cities, (key) =>
      of(ControlTestKit.ok(`City ${key}`)),
    );
    const fixture = TestBed.createComponent(SelectHostComponent);
    fixture.componentInstance.control.setValue(99);
    fixture.componentInstance.dictionary.set(dictionary as never);
    await SelectTestKit.settle(fixture);

    await SelectTestKit.search(fixture, 'sh');

    expect(SelectTestKit.selectionText(fixture)).toBe('City 99');
    expect(SelectTestKit.offered(fixture)).toEqual(['Tehran', 'Shiraz']);
  });

  it('resolves each unknown key with multiple and leaves loaded keys alone', async () => {
    const dictionary = SelectTestKit.answering(SelectTestKit.cities, (key) =>
      of(ControlTestKit.ok(`City ${key}`)),
    );
    const fixture = TestBed.createComponent(SelectHostComponent);
    fixture.componentInstance.multiple = true;
    fixture.componentInstance.control.setValue([10, 99]);
    fixture.componentInstance.dictionary.set(dictionary as never);
    await SelectTestKit.settle(fixture);

    expect(dictionary.$resolveTitle).toHaveBeenCalledTimes(1);
    expect(dictionary.$resolveTitle).toHaveBeenCalledWith(99);
    expect(SelectTestKit.labels(fixture)).toEqual(['Tehran', 'Shiraz', 'City 99']);
  });

  it('leaves no label when the host answers a failure envelope', async () => {
    const dictionary = SelectTestKit.answering(SelectTestKit.cities);
    const fixture = TestBed.createComponent(SelectHostComponent);
    fixture.componentInstance.control.setValue(99);
    fixture.componentInstance.dictionary.set(dictionary as never);
    await SelectTestKit.settle(fixture);

    expect(dictionary.$resolveTitle).toHaveBeenCalledWith(99);
    expect(SelectTestKit.selectionText(fixture)).toBeUndefined();
  });

  it('survives a failing title request and keeps the control usable', async () => {
    const dictionary = SelectTestKit.answering(SelectTestKit.cities, () =>
      throwError(() => new Error('down')),
    );
    const fixture = TestBed.createComponent(SelectHostComponent);
    fixture.componentInstance.control.setValue(99);
    fixture.componentInstance.dictionary.set(dictionary as never);
    await SelectTestKit.settle(fixture);

    expect(SelectTestKit.selectionText(fixture)).toBeUndefined();
    expect(SelectTestKit.offered(fixture)).toEqual(['Tehran', 'Shiraz']);
  });

  it('keeps every picked label with multiple', async () => {
    const dictionary = SelectTestKit.dictionary((call) =>
      of(ControlTestKit.page(call.dynamicField ? SelectTestKit.cities : SelectTestKit.provinces)) as never,
    );
    const fixture = TestBed.createComponent(SelectHostComponent);
    fixture.componentInstance.multiple = true;
    fixture.componentInstance.dictionary.set(dictionary as never);
    await SelectTestKit.settle(fixture);
    SelectTestKit.select(fixture).triggerEventHandler('ngModelChange', [1, 3]);
    await SelectTestKit.settle(fixture);

    await SelectTestKit.search(fixture, 'sh');

    expect(SelectTestKit.labels(fixture)).toEqual(['Tehran', 'Shiraz', 'Tehran', 'Gilan']);
    expect(SelectTestKit.offered(fixture)).toEqual(['Tehran', 'Shiraz']);
  });

  it('forgets a label once its key is no longer selected', async () => {
    const dictionary = SelectTestKit.dictionary((call) =>
      of(ControlTestKit.page(call.dynamicField ? SelectTestKit.cities : SelectTestKit.provinces)) as never,
    );
    const fixture = await SelectTestKit.renderPaged(dictionary);
    SelectTestKit.select(fixture).triggerEventHandler('ngModelChange', 2);
    SelectTestKit.select(fixture).triggerEventHandler('ngModelChange', null);
    await SelectTestKit.settle(fixture);

    await SelectTestKit.search(fixture, 'sh');
    fixture.componentInstance.control.setValue(2);
    await SelectTestKit.settle(fixture);

    expect(SelectTestKit.labels(fixture)).toEqual(['Tehran', 'Shiraz']);
  });

  it('does not call the host when static options are scrolled to the bottom', async () => {
    const dictionary = SelectTestKit.answering(SelectTestKit.cities);
    const fixture = await SelectTestKit.render();

    await SelectTestKit.scrollToBottom(fixture);

    expect(dictionary.$getDictionary).not.toHaveBeenCalled();
    expect(SelectTestKit.labels(fixture)).toEqual(['One', 'Two']);
  });

  it('takes the empty-list message from the notFoundText input', async () => {
    @Component({
      imports: [SardanapalSelectComponent],
      template: `<s-select [options]="[]" [notFoundText]="text" />`,
    })
    class NotFoundHostComponent {
      readonly text = 'Nothing to pick';
    }
    const fixture = TestBed.createComponent(NotFoundHostComponent);
    await SelectTestKit.settle(fixture);

    expect((SelectTestKit.select(fixture).componentInstance as NzSelectComponent).nzNotFoundContent).toBe(
      'Nothing to pick',
    );
  });
});
