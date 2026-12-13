import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { SardanapalPhoneNumberComponent } from '@harpm/sardanapal-ng';
import { DemoPageComponent } from './demo-page.component';

/** Phone digits bound to a form control. */
@Component({
  selector: 'app-phone-number-page',
  imports: [DemoPageComponent, ReactiveFormsModule, SardanapalPhoneNumberComponent],
  template: `
    <app-demo-page
      selector="s-phone-number"
      title="Phone number"
      lead="Phone digits. Everything that is not a digit is dropped, and the numeric keypad opens on phones. An emptied control gives an empty string."
    >
      <div class="demo-form">
        <s-phone-number [formControl]="phone" placeholder="Phone number" [maxLength]="15" />
      </div>
      <p class="demo-value">Digits: {{ phone.value ?? '' }}</p>
    </app-demo-page>
  `,
})
export class PhoneNumberPageComponent {
  protected readonly phone = new FormControl<string | null>('');
}
