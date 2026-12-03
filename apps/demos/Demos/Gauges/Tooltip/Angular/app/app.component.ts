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
  getText(item: { index?: number } | undefined, text?: string) {
    return `Racer ${item?.index !== undefined ? item.index + 1 : ''} - ${text} km/h`;
  }

  customizeTooltip = (arg: { index?: number; valueText?: string }) => ({
    text: this.getText(arg, arg.valueText),
  });

  customizeText = (arg: { item?: { index?: number }; text?: string }) => this.getText(arg.item, arg.text);
}

bootstrapApplication(AppComponent);
