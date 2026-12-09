import { bootstrapApplication } from '@angular/platform-browser';
import { HttpClient, provideHttpClient, withFetch } from '@angular/common/http';
import { Component, enableProdMode, inject } from '@angular/core';
import { DxCardViewModule } from 'devextreme-angular';
import 'devextreme/ui/text_area';
import { lastValueFrom } from 'rxjs';
import type { ValidationCallbackData, ValidationRule } from 'devextreme-angular/common';
import { Service } from './app.service';
import type { Employee } from './app.service';
import 'anti-forgery';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  providers: [Service],
  imports: [
    DxCardViewModule,
  ],
})
export class AppComponent {
  private readonly httpClient = inject(HttpClient);

  readonly employees = inject(Service).getEmployees();

  readonly phonePattern = /^\(\d{3}\) \d{3}-\d{4}$/i;

  readonly popupConfig = {
    title: 'Employee Info',
    showTitle: true,
    width: 700,
    height: 525,
  };

  altExpr({ fullName }: Employee) {
    return `Photo of ${fullName}`;
  }

  imageExpr({ picture }: Employee) {
    return picture;
  }

  calculateFullName({ firstName, lastName }: Employee) {
    return `${firstName} ${lastName}`;
  }

  emailValidationCallback = async (params: ValidationCallbackData) => {
    const emailValidationUrl = 'https://js.devexpress.com/Demos/NetCore/RemoteValidation/CheckUniqueEmailAddress';

    const result = await lastValueFrom(this.httpClient.get(emailValidationUrl, {
      params: {
        id: params.data.id,
        email: params.value,
      },
      responseType: 'json',
    }));

    return result;
  };

  hireDateValidationCallback = (params: ValidationCallbackData) => new Date(params.value) > new Date(params.data.birthDate);

  readonly emailValidationRules: ValidationRule[] = [
    { type: 'email' },
    {
      type: 'async',
      message: 'Email address is not unique',
      ignoreEmptyValue: true,
      validationCallback: this.emailValidationCallback,
    },
  ];
}

bootstrapApplication(AppComponent, {
  providers: [
    provideHttpClient(withFetch()),
  ],
});
