import { TestBed } from '@angular/core/testing';
import {
  Component,
  ErrorHandler,
  Input,
  OnInit,
  Output,
  input,
  inputBinding,
  model,
  output,
  outputBinding,
  signal,
  twoWayBinding,
} from '@angular/core';
import {
  DxPopupComponent,
  DxPopupService,
  type DxPopupServiceComponent,
  type DxPopupTypes,
} from 'devextreme-angular/ui/popup';
import { DxButtonModule } from 'devextreme-angular/ui/button';

import 'devextreme/dist/css/dx.light.css';

const SignalInput = (options: { required?: boolean } = {}) => Input({ isSignal: true, ...options } as Input);

@Component({
  template: '<div class="popup-input-content">{{ name() }}</div>',
})
class InputContentComponent implements OnInit {
  @SignalInput() name = input('default');

  nameOnInit: string | undefined;

  ngOnInit(): void {
    this.nameOnInit = this.name();
  }
}

@Component({
  template: '<div class="popup-required-input-content">{{ id() }}</div>',
})
class RequiredInputContentComponent {
  @SignalInput({ required: true }) id = input.required<number>();
}

@Component({
  template: '<div class="popup-output-content"></div>',
})
class OutputContentComponent {
  @Output() save = output<string>();
}

@Component({
  template: '<div class="popup-model-content">{{ value() }}</div>',
})
class ModelContentComponent {
  @SignalInput() @Output('valueChange') value = model(0);
}

@Component({
  imports: [DxButtonModule],
  selector: '',
  template: `<div class="popup-content" style="height:300px">
        <dx-button text="Test Button" (onClick)="onClick()"></dx-button>
    </div>`,
})
class PopupContentComponent {
  @Input() onClick = () => {};
}

const wait = (ms: number) => new Promise((resolve) => { setTimeout(resolve, ms); });

describe('Using DxPopupService', () => {
  let popupService: DxPopupService;

  beforeEach(() => {
    popupService = TestBed.inject(DxPopupService);
  });

  it('DxPopupService opens DxPopup with component passed as argument', async () => {
    const TITLE_MIN_WIDTH = 150;
    const POPUP_CONTENT_MAX_HEIGHT = 240;
    const popupOptions: DxPopupTypes.Properties = {
      showTitle: true,
      showCloseButton: true,
      title: 'TEST-POPUP-TITLE',
      height: 400,
      width: 600,
      toolbarItems: [{
        location: 'after',
        toolbar: 'bottom',
        widget: 'dxButton',
        options: {
          text: 'Disable',
        },
      }],
      onShown() {
        isPopupHidden = false;
      },
    };

    let isPopupHidden = true;

    const popupRef = popupService.open(PopupContentComponent, popupOptions);

    popupRef.onHidden.subscribe(() => {
      isPopupHidden = true;
    });

    expect(popupRef.contentRef.instance).toBeTruthy();

    popupRef.contentRef.instance.onClick = () => {
      popupRef.visible = false;
    };

    const popupEl: HTMLElement = document.querySelector('.dx-overlay-wrapper.dx-popup-wrapper .dx-overlay-content.dx-popup-normal');
    const popupCloseEl = popupEl.querySelector('.dx-toolbar .dx-button .dx-icon-close');
    const popupContentButtonEl: HTMLButtonElement = popupEl.querySelector('.popup-content .dx-button');

    const popupTitleBarEl: HTMLElement = popupEl.querySelector('.dx-toolbar .dx-toolbar-before .dx-toolbar-label');
    const popupContentEl: HTMLElement = popupEl.querySelector('.dx-popup-content');

    await wait(500);

    expect(isPopupHidden).toBeFalsy();
    expect(popupEl).toBeTruthy();
    expect(popupCloseEl).toBeTruthy();
    expect(Number.parseInt(popupTitleBarEl.style.maxWidth, 10)).toBeGreaterThan(TITLE_MIN_WIDTH);
    expect(Number.parseInt(popupContentEl.style.height, 10)).toBeLessThan(POPUP_CONTENT_MAX_HEIGHT);
    expect(popupContentButtonEl.textContent).toEqual('Test Button');

    popupContentButtonEl.click();

    await wait(500);

    expect(isPopupHidden).toBeTruthy();
    expect(popupRef.contentRef.hostView.destroyed).toBeTruthy();
  }, 3000);
});

describe('DxPopupService content bindings', () => {
  let popupService: DxPopupService;
  let popupRefs: DxPopupServiceComponent[];

  beforeEach(() => {
    popupService = TestBed.inject(DxPopupService);
    popupRefs = [];
  });

  afterEach(async () => {
    await Promise.all(popupRefs.map((popupRef) => popupRef.instance.hide()));

    await expect.poll(
      () => popupRefs.every((popupRef) => popupRef.contentRef.hostView.destroyed),
    ).toBe(true);
  });

  const getContentText = (popupRef: DxPopupServiceComponent): string => (
    (popupRef.contentRef.location.nativeElement as HTMLElement).textContent?.trim() ?? ''
  );

  it('sets inputs before the content is initialized and rendered', () => {
    const popupRef = popupService.open(InputContentComponent, {}, {
      bindings: [inputBinding('name', () => 'John')],
    });
    popupRefs.push(popupRef);

    expect(popupRef.contentRef.instance.nameOnInit).toBe('John');
    expect(getContentText(popupRef)).toBe('John');
  });

  it('supports required inputs', () => {
    const popupRef = popupService.open(RequiredInputContentComponent, {}, {
      bindings: [inputBinding('id', () => 42)],
    });
    popupRefs.push(popupRef);

    expect(popupRef.contentRef.instance.id()).toBe(42);
    expect(getContentText(popupRef)).toBe('42');
  });

  it('updates the content when a bound signal changes', async () => {
    const name = signal('John');
    const popupRef = popupService.open(InputContentComponent, {}, {
      bindings: [inputBinding('name', name)],
    });
    popupRefs.push(popupRef);

    name.set('Jane');

    await expect.poll(() => getContentText(popupRef)).toBe('Jane');
  });

  it('subscribes to outputs', () => {
    const onSave = vi.fn();
    const popupRef = popupService.open(OutputContentComponent, {}, {
      bindings: [outputBinding('save', onSave)],
    });
    popupRefs.push(popupRef);

    popupRef.contentRef.instance.save.emit('saved');

    expect(onSave).toHaveBeenCalledExactlyOnceWith('saved');
  });

  it('supports two-way bindings', () => {
    const value = signal(1);
    const popupRef = popupService.open(ModelContentComponent, {}, {
      bindings: [twoWayBinding('value', value)],
    });
    popupRefs.push(popupRef);

    expect(getContentText(popupRef)).toBe('1');

    popupRef.contentRef.instance.value.set(5);

    expect(value()).toBe(5);
  });

  it('keeps default input values when no bindings are passed', () => {
    const popupRef = popupService.open(InputContentComponent);
    popupRefs.push(popupRef);

    expect(popupRef.contentRef.instance.nameOnInit).toBe('default');
    expect(getContentText(popupRef)).toBe('default');
  });

  it('destroys the popup when a binding targets an unknown input', () => {
    const destroySpy = vi.spyOn(DxPopupComponent.prototype, 'ngOnDestroy');

    expect(() => popupService.open(InputContentComponent, {}, {
      bindings: [inputBinding('unknown', () => 'John')],
    })).toThrow(/NG0315/);

    expect(destroySpy).toHaveBeenCalledOnce();
  });

  it('destroys the popup when a required input is not bound', () => {
    const destroySpy = vi.spyOn(DxPopupComponent.prototype, 'ngOnDestroy');

    expect(() => popupService.open(RequiredInputContentComponent)).toThrow(/NG0950/);

    expect(destroySpy).toHaveBeenCalledOnce();
  });

  it('destroys the popup and keeps the original error when onInitialized throws', () => {
    const destroySpy = vi.spyOn(DxPopupComponent.prototype, 'ngOnDestroy');

    expect(() => popupService.open(InputContentComponent, {
      onInitialized: () => { throw new Error('onInitialized failed'); },
    })).toThrow('onInitialized failed');

    expect(destroySpy).toHaveBeenCalledOnce();
  });

  it('keeps the original error and reports the teardown error when destroying also fails', () => {
    const handleErrorSpy = vi.spyOn(TestBed.inject(ErrorHandler), 'handleError').mockImplementation(() => {});
    const disposingError = new Error('onDisposing failed');

    expect(() => popupService.open(RequiredInputContentComponent, {
      onDisposing: () => { throw disposingError; },
    })).toThrow(/NG0950/);

    expect(handleErrorSpy).toHaveBeenCalledExactlyOnceWith(disposingError);
  });

  it('keeps the original error when the ErrorHandler throws while reporting the teardown error', () => {
    const handleErrorSpy = vi.spyOn(TestBed.inject(ErrorHandler), 'handleError').mockImplementation(() => {
      throw new Error('handleError failed');
    });
    const disposingError = new Error('onDisposing failed');

    expect(() => popupService.open(RequiredInputContentComponent, {
      onDisposing: () => { throw disposingError; },
    })).toThrow(/NG0950/);

    expect(handleErrorSpy).toHaveBeenCalledExactlyOnceWith(disposingError);
  });
});
