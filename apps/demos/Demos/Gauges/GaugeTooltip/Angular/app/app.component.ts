import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode } from '@angular/core';
import { DxCircularGaugeModule } from 'devextreme-angular';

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
  customizeTooltip = ({ valueText }: { valueText?: string }) => ({
    text: `${valueText} ohm`,
  });
}

bootstrapApplication(AppComponent);
