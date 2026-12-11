import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DxFormModule } from 'devextreme-angular';
import { EmployeeService } from './employee.service';
import { DxCheckBoxTypes } from 'devextreme-angular/ui/check-box';
import { DxButtonTypes } from 'devextreme-angular/ui/button';
import { DxTextBoxTypes } from 'devextreme-angular/ui/text-box';
import { Employee } from './employee.model';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, DxFormModule],
  templateUrl: './inputs-list-in-form.component.html',
})
export class InputsListInFormComponent {
  private readonly cdr = inject(ChangeDetectorRef);

  employee: Employee;
  isHomeAddressVisible = true;
  phoneOptions: DxTextBoxTypes.Properties[] = [];

  checkBoxOptions: DxCheckBoxTypes.Properties = {
    text: 'Show Address',
    value: true,
    onValueChanged: (e: DxCheckBoxTypes.ValueChangedEvent) => {
      this.isHomeAddressVisible = e.component.option('value') as boolean;
      this.cdr.markForCheck();
    },
  };

  addPhoneButtonOptions: DxButtonTypes.Properties = {
    icon: 'add',
    text: 'Add phone',
    onClick: () => {
      this.employee.Phones.push('');
      this.phoneOptions = this.getPhonesOptions(this.employee.Phones);
      this.cdr.markForCheck();
    },
  };

  constructor(service: EmployeeService) {
    this.employee = service.getEmployee();
    this.phoneOptions = this.getPhonesOptions(this.employee.Phones);
  }

  getPhonesOptions = (phones: string[]) =>
    phones.map((_, index) => this.generateNewPhoneOptions(index));

  generateNewPhoneOptions(index: number): DxTextBoxTypes.Properties {
    return {
      mask: '+1 (X00) 000-0000',
      maskRules: { X: /[01-9]/ },
      buttons: [
        {
          name: 'trash',
          location: 'after',
          options: {
            stylingMode: 'text',
            icon: 'trash',
            onClick: () => {
              this.employee.Phones.splice(index, 1);
              this.phoneOptions = this.getPhonesOptions(this.employee.Phones);
              this.cdr.markForCheck();
            },
          },
        },
      ],
    };
  }
}