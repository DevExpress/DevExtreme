/* tslint:disable:max-line-length */
import {
    Component,
    NgModule,
    Host,
    SkipSelf,
    Input,
    ContentChildren,
    QueryList
} from '@angular/core';
import type { Attachment, User, Reasoning, ToolCall, MessageType } from 'devextreme/ui/chat';

import {
    DxIntegrationModule,
    NestedOptionHost,
} from 'devextreme-angular/core';
import { CollectionNestedOption } from 'devextreme-angular/core';

import { PROPERTY_TOKEN_items } from 'devextreme-angular/core/tokens';

import {
    PROPERTY_TOKEN_attachments,
    PROPERTY_TOKEN_toolCalls,
} from 'devextreme-angular/core/tokens';

@Component({
    selector: 'dxi-chat-chat-item',
    template: '',
    styles: [''],
    imports: [ DxIntegrationModule ],
    providers: [
        NestedOptionHost,
        {
           provide: PROPERTY_TOKEN_items,
           useExisting: DxiChatChatItemComponent,
        }
    ]
})
export class DxiChatChatItemComponent extends CollectionNestedOption {
    @ContentChildren(PROPERTY_TOKEN_attachments)
    set _attachmentsContentChildren(value: QueryList<CollectionNestedOption>) {
        this.setChildren('attachments', value);
    }
    
    @ContentChildren(PROPERTY_TOKEN_toolCalls)
    set _toolCallsContentChildren(value: QueryList<CollectionNestedOption>) {
        this.setChildren('toolCalls', value);
    }
    
    @Input()
    get alt(): string {
        return this._getOption('alt');
    }
    set alt(value: string) {
        this._setOption('alt', value);
    }

    @Input()
    get attachments(): Array<Attachment> {
        return this._getOption('attachments');
    }
    set attachments(value: Array<Attachment>) {
        this._setOption('attachments', value);
    }

    @Input()
    get author(): User {
        return this._getOption('author');
    }
    set author(value: User) {
        this._setOption('author', value);
    }

    @Input()
    get id(): number | string {
        return this._getOption('id');
    }
    set id(value: number | string) {
        this._setOption('id', value);
    }

    @Input()
    get isDeleted(): boolean {
        return this._getOption('isDeleted');
    }
    set isDeleted(value: boolean) {
        this._setOption('isDeleted', value);
    }

    @Input()
    get isEdited(): boolean {
        return this._getOption('isEdited');
    }
    set isEdited(value: boolean) {
        this._setOption('isEdited', value);
    }

    @Input()
    get reasoning(): Reasoning {
        return this._getOption('reasoning');
    }
    set reasoning(value: Reasoning) {
        this._setOption('reasoning', value);
    }

    @Input()
    get src(): string {
        return this._getOption('src');
    }
    set src(value: string) {
        this._setOption('src', value);
    }

    @Input()
    get text(): string {
        return this._getOption('text');
    }
    set text(value: string) {
        this._setOption('text', value);
    }

    @Input()
    get timestamp(): Date | number | string {
        return this._getOption('timestamp');
    }
    set timestamp(value: Date | number | string) {
        this._setOption('timestamp', value);
    }

    @Input()
    get toolCalls(): Array<ToolCall> {
        return this._getOption('toolCalls');
    }
    set toolCalls(value: Array<ToolCall>) {
        this._setOption('toolCalls', value);
    }

    @Input()
    get type(): MessageType {
        return this._getOption('type');
    }
    set type(value: MessageType) {
        this._setOption('type', value);
    }


    protected get _optionPath() {
        return 'items';
    }

    constructor(@SkipSelf() @Host() parentOptionHost: NestedOptionHost,
            @Host() optionHost: NestedOptionHost) {
        super();
        parentOptionHost.setNestedOption(this);
        optionHost.setHost(this, this._fullOptionPath.bind(this));
    }



    ngOnDestroy() {
        this._deleteRemovedOptions(this._fullOptionPath());
    }
}

@NgModule({
  imports: [
    DxiChatChatItemComponent
  ],
  exports: [
    DxiChatChatItemComponent
  ],
})
export class DxiChatChatItemModule { }
