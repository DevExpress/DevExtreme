import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode } from '@angular/core';
import { DxCircularGaugeModule } from 'devextreme-angular/ui/circular-gauge';
import type { DxCircularGaugeTypes } from 'devextreme-angular/ui/circular-gauge';
import { DxLinearGaugeModule } from 'devextreme-angular/ui/linear-gauge';
import type { DxLinearGaugeTypes } from 'devextreme-angular/ui/linear-gauge';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

type ScaleLabel = DxLinearGaugeTypes.ScaleLabel | DxCircularGaugeTypes.ScaleLabel;

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  imports: [
    DxLinearGaugeModule,
    DxCircularGaugeModule,
  ],
})
export class AppComponent {
  customizeText: NonNullable<ScaleLabel['customizeText']> = ({ valueText }) => `${valueText}°`;
}

bootstrapApplication(AppComponent);
