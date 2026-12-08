import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode } from '@angular/core';
import { DxCircularGaugeModule } from 'devextreme-angular/ui/circular-gauge';
import type { DxCircularGaugeTypes } from 'devextreme-angular/ui/circular-gauge';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  imports: [
    DxCircularGaugeModule,
  ],
})
export class AppComponent {
  customizeText: NonNullable<DxCircularGaugeTypes.ScaleLabel['customizeText']> = ({ valueText }) => `${valueText} °C`;
}

bootstrapApplication(AppComponent);
