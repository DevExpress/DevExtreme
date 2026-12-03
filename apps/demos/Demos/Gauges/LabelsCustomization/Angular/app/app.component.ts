import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode } from '@angular/core';
import { DxBarGaugeModule } from 'devextreme-angular';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  imports: [
    DxBarGaugeModule,
  ],
})

export class AppComponent {
  customizeText(arg: { valueText?: string }) {
    return `${arg.valueText} %`;
  }
}

bootstrapApplication(AppComponent);
