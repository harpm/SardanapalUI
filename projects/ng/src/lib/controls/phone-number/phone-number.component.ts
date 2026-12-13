import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NzInputModule } from 'ng-zorro-antd/input';
import { SardanapalTextControlBase } from '../text-control-base';

/**
 * Phone digits. Everything the user types that is not a digit is dropped, so the value is
 * always digits or `''` when emptied. A leading zero survives, unlike the Identity wire
 * number. Works with `ngModel`, `formControl` and `formControlName`.
 */
@Component({
  selector: 's-phone-number',
  imports: [NzInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host { display: block; }'],
  templateUrl: './phone-number.component.html',
})
export class SardanapalPhoneNumberComponent extends SardanapalTextControlBase {
  override writeValue(value: string | null): void {
    super.writeValue(value === null || value === undefined ? null : this.digitsOf(value));
  }

  protected onInput(box: HTMLInputElement): void {
    const digits = this.digitsOf(box.value);
    if (box.value !== digits) {
      box.value = digits;
    }
    this.updateValue(digits);
  }

  private digitsOf(raw: string): string {
    return raw.replace(/\D/g, '');
  }
}
