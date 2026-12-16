import { bootstrapApplication } from '@angular/platform-browser';
import { Component, enableProdMode, inject } from '@angular/core';
import { provideHttpClient, withFetch } from '@angular/common/http';

import { DxDiagramModule } from 'devextreme-angular';
import { ArrayStore } from 'devextreme-angular/common/data';
import { Service } from './app.service';
import type { OrgItem } from './app.service';

type DiagramItem = OrgItem & {
  Width?: number;
  Height?: number;
};

if (!/localhost/.test(document.location.host)) {
  enableProdMode();
}

@Component({
  selector: 'demo-app',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  providers: [Service],
  preserveWhitespaces: true,
  imports: [
    DxDiagramModule,
  ],
})
export class AppComponent {
  private readonly service = inject(Service);

  readonly orgItemsDataSource = new ArrayStore({
    key: 'ID',
    data: this.service.getOrgItems(),
  });

  readonly orgLinksDataSource = new ArrayStore({
    key: 'ID',
    data: this.service.getOrgLinks(),
  });

  itemTypeExpr(obj: DiagramItem, value?: string) {
    if (value) {
      obj.Type = (value === 'rectangle') ? undefined : 'group';
      return null;
    }
    return obj.Type === 'group' ? 'ellipse' : 'rectangle';
  }

  itemWidthExpr(obj: DiagramItem, value?: number) {
    if (value) {
      obj.Width = value;
      return null;
    }
    return obj.Width || (obj.Type === 'group' && 1.5) || 1;
  }

  itemHeightExpr(obj: DiagramItem, value?: number) {
    if (value) {
      obj.Height = value;
      return null;
    }
    return obj.Height || (obj.Type === 'group' && 1) || 0.75;
  }

  itemTextStyleExpr(obj: DiagramItem) {
    if (obj.Level === 'senior') { return { 'font-weight': 'bold', 'text-decoration': 'underline' }; }
    return {};
  }

  itemStyleExpr(obj: DiagramItem) {
    const style: Record<string, string> = { stroke: '#444444' };
    if (obj.Type === 'group') { style.fill = '#f3f3f3'; }
    return style;
  }

  linkStyleExpr() {
    return { stroke: '#444444' };
  }

  linkFromLineEndExpr() {
    return 'none';
  }

  linkToLineEndExpr() {
    return 'none';
  }
}

bootstrapApplication(AppComponent, {
  providers: [
    provideHttpClient(withFetch()),
  ],
});
