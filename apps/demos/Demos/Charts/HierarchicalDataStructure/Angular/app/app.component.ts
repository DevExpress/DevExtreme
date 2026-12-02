import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode, inject } from '@angular/core';
import { DxTreeMapModule } from 'devextreme-angular';
import type { DxTreeMapTypes } from 'devextreme-angular/ui/tree-map';
import { Service } from './app.service';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  providers: [Service],
  imports: [
    DxTreeMapModule,
  ],
})
export class AppComponent {
  readonly citiesPopulations = inject(Service).getCitiesPopulations();

  customizeTooltip(arg: { node: DxTreeMapTypes.ClickEvent['node']; valueText: string }) {
    const data = arg.node.data;
    let result = null;

    if (arg.node.isLeaf()) {
      result = `<span class='city'>${data.name}</span> (${
        data.country})<br/>Population: ${arg.valueText}`;
    }

    return {
      text: result,
    };
  }
}

bootstrapApplication(AppComponent);
