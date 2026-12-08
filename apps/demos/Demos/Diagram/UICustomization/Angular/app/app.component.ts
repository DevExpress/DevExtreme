import { bootstrapApplication } from '@angular/platform-browser';
import {
  Component, enableProdMode, inject, viewChild,
} from '@angular/core';
import { HttpClient, provideHttpClient, withFetch } from '@angular/common/http';

import { DxDiagramModule, DxDiagramComponent } from 'devextreme-angular';
import type { DxDiagramTypes } from 'devextreme-angular/ui/diagram';
import { confirm } from 'devextreme/ui/dialog';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  preserveWhitespaces: true,
  imports: [
    DxDiagramModule,
  ],
})
export class AppComponent {
  private readonly diagram = viewChild.required(DxDiagramComponent);

  constructor() {
    inject(HttpClient).get('../../../../data/diagram-flow.json').subscribe({
      next: (data) => { this.diagram().instance.import(JSON.stringify(data)); },
      error: () => { throw new Error('Data Loading Error'); },
    });
  }

  onCustomCommand(e: DxDiagramTypes.CustomCommandEvent) {
    if (e.name === 'clear') {
      const result = confirm('Are you sure you want to clear the diagram? This action cannot be undone.', 'Warning');
      result.then(
        (dialogResult) => {
          if (dialogResult) {
            e.component.import('');
          }
        },
      );
    }
  }
}

bootstrapApplication(AppComponent, {
  providers: [
    provideHttpClient(withFetch()),
  ],
});
