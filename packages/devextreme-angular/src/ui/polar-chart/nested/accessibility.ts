/* tslint:disable:max-line-length */
import {
    Component,
    OnInit,
    OnDestroy,
    NgModule,
    Host,
    SkipSelf,
    Input
} from '@angular/core';

import {
    DxIntegrationModule,
    NestedOptionHost,
} from 'devextreme-angular/core';
import { NestedOption } from 'devextreme-angular/core';

@Component({
    selector: 'dxo-polar-chart-accessibility',
    template: '',
    styles: [''],
    imports: [ DxIntegrationModule ],
    providers: [NestedOptionHost]
})
export class DxoPolarChartAccessibilityComponent extends NestedOption implements OnDestroy, OnInit  {
    @Input()
    get customizePointDescription(): ((pointInfo: any) => string) | undefined {
        return this._getOption('customizePointDescription');
    }
    set customizePointDescription(value: ((pointInfo: any) => string) | undefined) {
        this._setOption('customizePointDescription', value);
    }

    @Input()
    get customizeSeriesDescription(): ((seriesInfo: { seriesColor: string, seriesIndex: number, seriesName: any }) => string) | undefined {
        return this._getOption('customizeSeriesDescription');
    }
    set customizeSeriesDescription(value: ((seriesInfo: { seriesColor: string, seriesIndex: number, seriesName: any }) => string) | undefined) {
        this._setOption('customizeSeriesDescription', value);
    }

    @Input()
    get description(): string | undefined {
        return this._getOption('description');
    }
    set description(value: string | undefined) {
        this._setOption('description', value);
    }


    protected get _optionPath() {
        return 'accessibility';
    }

    constructor(@SkipSelf() @Host() parentOptionHost: NestedOptionHost,
            @Host() optionHost: NestedOptionHost) {
        super();
        parentOptionHost.setNestedOption(this);
        optionHost.setHost(this, this._fullOptionPath.bind(this));
    }


    ngOnInit() {
        this._addRecreatedComponent();
    }

    ngOnDestroy() {
        this._addRemovedOption(this._getOptionPath());
    }

}

@NgModule({
  imports: [
    DxoPolarChartAccessibilityComponent
  ],
  exports: [
    DxoPolarChartAccessibilityComponent
  ],
})
export class DxoPolarChartAccessibilityModule { }
