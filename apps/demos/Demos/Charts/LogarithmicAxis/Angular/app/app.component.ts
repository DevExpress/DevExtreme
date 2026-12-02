import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode, inject } from '@angular/core';
import { DxChartModule } from 'devextreme-angular';
import { Service } from './app.service';

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  providers: [Service],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  imports: [
    DxChartModule,
  ],
})
export class AppComponent {
  readonly relativeMasses = inject(Service).getRelativeMasses();

  readonly customizePoint = ({ data: { type } }: { data: { type: 'Star' | 'Satellite' } }) => (
    {
      Star: {
        color: 'red',
        hoverStyle: { border: { color: 'red' } },
      },
      Satellite: {
        color: 'gray',
        hoverStyle: { border: { color: 'gray' } },
      },
    }[type]);
}

bootstrapApplication(AppComponent);
