import { Component } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { beforeEach, describe, expect, it } from 'vitest';
import { SardanapalPhoneNumberComponent } from '../../../public-api';
import { ControlTestKit } from '../test-kit';

@Component({
  imports: [SardanapalPhoneNumberComponent, ReactiveFormsModule],
  template: `<s-phone-number [formControl]="control" placeholder="Phone" autocomplete="tel" />`,
})
class ReactiveHostComponent {
  readonly control = new FormControl<string | null>('09120000000');
}

@Component({
  imports: [SardanapalPhoneNumberComponent, FormsModule],
  template: `<s-phone-number [(ngModel)]="phone" />`,
})
class ModelHostComponent {
  phone: string | null = '09120000000';
}

class PhoneNumberTestKit {
  static input(fixture: { nativeElement: HTMLElement }): HTMLInputElement {
    return fixture.nativeElement.querySelector('input') as HTMLInputElement;
  }
}

describe('s-phone-number', () => {
  beforeEach(() => ControlTestKit.installBrowserStubs());

  it('shows the form value and the phone attributes', async () => {
    const fixture = await ControlTestKit.render(ReactiveHostComponent);
    const input = PhoneNumberTestKit.input(fixture);

    expect(input.value).toBe('09120000000');
    expect(input.placeholder).toBe('Phone');
    expect(input.getAttribute('autocomplete')).toBe('tel');
    expect(input.getAttribute('inputmode')).toBe('numeric');
  });

  it('drops everything the user types that is not a digit', async () => {
    const fixture = await ControlTestKit.render(ReactiveHostComponent);
    const input = PhoneNumberTestKit.input(fixture);

    ControlTestKit.type(input, '0912-000 abcd 0000');
    expect(input.value).toBe('09120000000');
    expect(fixture.componentInstance.control.value).toBe('09120000000');
  });

  it('strips non-digits from a value the form writes', async () => {
    const fixture = await ControlTestKit.render(ReactiveHostComponent);

    fixture.componentInstance.control.setValue('+98 912 000 0000');
    fixture.detectChanges();
    expect(PhoneNumberTestKit.input(fixture).value).toBe('989120000000');

    fixture.componentInstance.control.setValue(null);
    fixture.detectChanges();
    expect(PhoneNumberTestKit.input(fixture).value).toBe('');
  });

  it('gives an empty string when emptied', async () => {
    const fixture = await ControlTestKit.render(ReactiveHostComponent);

    ControlTestKit.type(PhoneNumberTestKit.input(fixture), '');

    expect(fixture.componentInstance.control.value).toBe('');
  });

  it('keeps typing in the form control, marked touched on blur', async () => {
    const fixture = await ControlTestKit.render(ReactiveHostComponent);
    const control = fixture.componentInstance.control;
    const input = PhoneNumberTestKit.input(fixture);

    ControlTestKit.type(input, '9121112222');
    expect(control.touched).toBe(false);
    input.dispatchEvent(new Event('blur'));

    expect(control.value).toBe('9121112222');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(true);
  });

  it('disables the native input with the form control', async () => {
    const fixture = await ControlTestKit.render(ReactiveHostComponent);

    fixture.componentInstance.control.disable();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(PhoneNumberTestKit.input(fixture).disabled).toBe(true);
  });

  it('works with ngModel', async () => {
    const fixture = await ControlTestKit.render(ModelHostComponent);
    const input = PhoneNumberTestKit.input(fixture);

    expect(input.value).toBe('09120000000');
    ControlTestKit.type(input, '+1 (555) 0100');

    expect(fixture.componentInstance.phone).toBe('15550100');
  });
});
