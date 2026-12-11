import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode } from '@angular/core';
import { DxLinearGaugeModule } from 'devextreme-angular';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  imports: [
    DxLinearGaugeModule,
  ],
})
export class AppComponent {
  customizeText = ({ valueText }: { valueText?: string }) => `$${valueText}`;
}

bootstrapApplication(AppComponent);
