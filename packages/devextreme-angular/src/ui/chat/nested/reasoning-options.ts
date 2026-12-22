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
    selector: 'dxo-chat-reasoning-options',
    template: '',
    styles: [''],
    imports: [ DxIntegrationModule ],
    providers: [NestedOptionHost]
})
export class DxoChatReasoningOptionsComponent extends NestedOption implements OnDestroy, OnInit {
    @Input()
    get showInMessageTemplate(): boolean {
        return this._getOption('showInMessageTemplate');
    }
    set showInMessageTemplate(value: boolean) {
        this._setOption('showInMessageTemplate', value);
    }

    protected get _optionPath() {
        return 'reasoningOptions';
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
    DxoChatReasoningOptionsComponent
  ],
  exports: [
    DxoChatReasoningOptionsComponent
  ],
})
export class DxoChatReasoningOptionsModule { }
