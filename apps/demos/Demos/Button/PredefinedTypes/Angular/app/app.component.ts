import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode } from '@angular/core';
import { DxButtonModule } from 'devextreme-angular';
import type { DxButtonTypes } from 'devextreme-angular/ui/button';
import notify from 'devextreme/ui/notify';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  imports: [
    DxButtonModule,
  ],
})

export class AppComponent {
  private readonly capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

  readonly click = (e: DxButtonTypes.ClickEvent): void => {
    const buttonText = e.component.option('text') ?? '';
    notify(`The ${this.capitalize(buttonText)} button was clicked`);
  };
}

bootstrapApplication(AppComponent);
