import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, NgForm, NgModel } from '@angular/forms';
import { describe, expect, it } from 'vitest';

@Component({
  imports: [FormsModule],
  template: `
    <ng-container *ngTemplateOutlet="tpl" />
    <ng-template #tpl>
      <form (ngSubmit)="submit()">
        <input [(ngModel)]="name" [ngModelOptions]="{ standalone: true }" />
      </form>
    </ng-template>
  `,
})
class ProbeHostComponent {
  name = 'x';
  submit(): void {}
}

describe('probe', () => {
  it('inspects ngModel parent and options', async () => {
    const fixture: ComponentFixture<ProbeHostComponent> = TestBed.createComponent(ProbeHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const model = fixture.debugElement.query((node) => node.injector.get(NgModel, null) !== null);
    const ngModel = model.injector.get(NgModel);
    const el = (fixture.nativeElement as HTMLElement).querySelector('form') as HTMLFormElement;
    console.log('form has NgForm attr:', el.getAttribute('ngnoform'));
    console.log('parent ControlContainer:', ngModel?.['_parent']);
    console.log('options:', JSON.stringify(ngModel?.['options']));
    console.log('registered:', ngModel?.['_registered']);
    expect(true).toBe(true);
  });
});
