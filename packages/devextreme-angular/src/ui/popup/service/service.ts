import {
  Injectable,
  ApplicationRef,
  createComponent,
  Injector,
  EmbeddedViewRef,
  ComponentRef,
  Type,
  RendererFactory2,
  type Binding,
  ErrorHandler,
} from '@angular/core';
import { DxPopupComponent, DxPopupTypes } from '../component';
import { PopupServiceComponent } from './service.component';

export type DxPopupServiceComponent<T = any> = DxPopupComponent & { contentRef: ComponentRef<T> }

export interface DxPopupServiceContentOptions {
  bindings?: Binding[];
}

@Injectable({
  providedIn: 'root',
})
export class DxPopupService {
  constructor(
    private readonly injector: Injector,
    private readonly applicationRef: ApplicationRef,
    private readonly rendererFactory: RendererFactory2,
  ) {}

  open<T>(
    contentComponent: Type<T>,
    popupOptions?: DxPopupTypes.Properties,
    contentOptions?: DxPopupServiceContentOptions,
  ): DxPopupServiceComponent<T> {
    const serviceInjector = Injector.create({
      providers: [
        { provide: 'popupServiceContentComponent', useValue: contentComponent },
        { provide: 'popupServiceOptions', useValue: popupOptions },
        { provide: 'popupServiceContentOptions', useValue: contentOptions },
      ],
      parent: this.injector
    });
    const componentRef = createComponent(PopupServiceComponent<T>, {
      environmentInjector: this.applicationRef.injector,
      elementInjector: serviceInjector,
    });
    const cmpInstance = componentRef.instance;

    cmpInstance.onHidden.subscribe(() => {
      this.applicationRef.detachView(componentRef.hostView);

      componentRef.destroy();
    });

    try {
      componentRef.changeDetectorRef.detectChanges();
    } catch (error) {
      this.destroyAfterFailedOpen(componentRef);

      throw error;
    }

    this.applicationRef.attachView(componentRef.hostView);

    const domElem = (componentRef.hostView as EmbeddedViewRef<any>).rootNodes[0] as HTMLElement;
    const renderer = this.rendererFactory.createRenderer(null, null);

    renderer.appendChild(document.body, domElem);

    cmpInstance.visible = true;

    return componentRef.instance;
  }

  // The caller of open() gets the error that made it fail; a teardown error is only reported
  private destroyAfterFailedOpen(componentRef: ComponentRef<unknown>): void {
    try {
      componentRef.destroy();
    } catch (destroyError) {
      try {
        this.injector.get(ErrorHandler).handleError(destroyError);
      } catch {
        // An application ErrorHandler can throw too; that error must not replace the original one
      }
    }
  }
}
