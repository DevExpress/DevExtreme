import * as React from 'react';
import { default as dxRender } from 'devextreme/core/renderer';
import { useEffect, useContext } from 'react';
import { TemplateWrapper } from '../template-wrapper';
import { cleanup, render } from '@testing-library/react';
import * as events from 'devextreme/events';
import { RemovalLockerContext, UpdateLocker } from '../contexts';
import { TemplateFunc } from '../types';

function TemplateComponent(args: { data, index, onRendered?, effect?, multipleRoots }) {
  const { data, index, onRendered, effect, multipleRoots } = args;

  effect?.();

  useEffect(() => {
    onRendered?.();
  }, [onRendered]);

  return multipleRoots
    ? (
      <>
        <div className='template-element-1'>{`${data.text} - ${index}`}</div>
        <div className='template-element-2'>{`${data.text} - ${index}`}</div>
      </>
    )
    : (
      <div className='template-element'>{`${data.text} - ${index}`}</div>
    );
}

function getComponentTemplateFunction(effect?, multipleRoots = false): TemplateFunc {
  return ({ data, index, onRendered }) => {
    return (
      <TemplateComponent
        data={data}
        index={index}
        onRendered={onRendered}
        effect={effect}
        multipleRoots={multipleRoots}
      />
    );
  };
}

const textTemplateFunction: TemplateFunc = ({ data, index }) => {
  return `${data.text} - ${index}`;
};

describe('Template Wrapper', () => {
  afterEach(() => {
    jest.clearAllMocks();
    cleanup();
  });

  it('works with locker in the context correctly', async () => {
    let onRemovedFired = false;
    let removalLocker: UpdateLocker | undefined = undefined;

    const onRemoved = () => {
      onRemovedFired = true;
    };

    const templateEffect = () => {
      const locker = useContext(RemovalLockerContext);

      removalLocker = locker;
    }
  
    const templateFunction = getComponentTemplateFunction(templateEffect);

    const { rerender } = render(
      <>
        <div className='template-container' />
      </>
    );

    rerender(
      <>
        <div className='template-container' />
        <TemplateWrapper
          key='1'
          componentKey='1'
          templateFactory={templateFunction}
          data={{ text: 'My template' }}
          index={1}
          onRendered={() => undefined}
          container={document.querySelector('.template-container')!}
          onRemoved={onRemoved}
        />
      </>
    );

    removalLocker = removalLocker as any as UpdateLocker;

    expect(removalLocker).not.toBeNull();

    events.triggerHandler(document.querySelector('.template-element')!, 'dxremove');

    await Promise.resolve();
    expect(onRemovedFired).toBeTruthy();

    onRemovedFired = false;
    rerender(
      <>
        <div className='template-container' />
        <TemplateWrapper
          key='2'
          componentKey='2'
          templateFactory={templateFunction}
          data={{ text: 'My template' }}
          index={1}
          onRendered={() => undefined}
          container={document.querySelector('.template-container')!}
          onRemoved={onRemoved}
        />
      </>
    );

    removalLocker.lock();
    events.triggerHandler(document.querySelector('.template-element')!, 'dxremove');

    await Promise.resolve();
    expect(onRemovedFired).toBeFalsy();

    rerender(
      <>
        <div className='template-container' />
        <TemplateWrapper
          key='3'
          componentKey='3'
          templateFactory={templateFunction}
          data={{ text: 'My template' }}
          index={1}
          onRendered={() => undefined}
          container={document.querySelector('.template-container')!}
          onRemoved={onRemoved}
        />
      </>
    );

    removalLocker.lock();
    events.triggerHandler(document.querySelector('.template-element')!, 'dxremove');

    await Promise.resolve();
    expect(onRemovedFired).toBeFalsy();

    rerender(
      <>
        <div className='template-container' />
        <TemplateWrapper
          key='4'
          componentKey='4'
          templateFactory={templateFunction}
          data={{ text: 'My template' }}
          index={1}
          onRendered={() => undefined}
          container={document.querySelector('.template-container')!}
          onRemoved={onRemoved}
        />
      </>
    );

    removalLocker.unlock();
    events.triggerHandler(document.querySelector('.template-element')!, 'dxremove');

    await Promise.resolve();
    expect(onRemovedFired).toBeTruthy();
  });

  it('does not fire onRemove when the event comes from wrappers', async () => {
    let onRemovedFired = false;

    const onRemoved = () => {
      onRemovedFired = true;
    };
  
    const templateFunction = getComponentTemplateFunction();

    const { rerender } = render(
      <>
        <div className='template-container' />
      </>
    );

    rerender(
      <>
        <div className='template-container' />
        <TemplateWrapper
          key='1'
          componentKey='1'
          templateFactory={templateFunction}
          data={{ text: 'My template' }}
          index={1}
          onRendered={() => undefined}
          container={document.querySelector('.template-container')!}
          onRemoved={(onRemoved)}
        />
      </>
    );

    events.triggerHandler(document.querySelector('.template-element')!, 'dxremove', { isUnmounting: true });

    await Promise.resolve();
    expect(onRemovedFired).toBeFalsy();

    rerender(
      <>
        <div className='template-container' />
        <TemplateWrapper
          key='2'
          componentKey='2'
          templateFactory={templateFunction}
          data={{ text: 'My template' }}
          index={1}
          onRendered={() => undefined}
          container={document.querySelector('.template-container')!}
          onRemoved={(onRemoved)}
        />
      </>
    );

    events.triggerHandler(document.querySelector('.template-element')!, 'dxremove');

    await Promise.resolve();
    expect(onRemovedFired).toBeTruthy();
  });

  it('adds hidden node', () => {
    const templateFunction: TemplateFunc = getComponentTemplateFunction();

    const { rerender } = render(
      <>
        <div className='template-container' />
      </>
    );

    rerender(
      <>
        <div className='template-container' />
        <TemplateWrapper
          key='1'
          componentKey='1'
          templateFactory={templateFunction}
          data={{ text: 'My template' }}
          index={1}
          onRendered={() => undefined}
          container={document.querySelector('.template-container')!}
          onRemoved={() => undefined}
        />
      </>
    );

    expect(document.querySelector('.template-container')?.outerHTML)
      .toBe('<div class="template-container"><div class="template-element">My template - 1</div><div style="display: none;" class="__dx_react_guard_node__"></div></div>');
  });

  it('chooses hidden node element type correctly', () => {
    const templateFunction: TemplateFunc = getComponentTemplateFunction();

    function TableBodyComponent({ data, index }) {
      return (
        <tbody className='tbody-template-element'>
          <tr>
            <td>
              {`${data.text} - ${index}`}
            </td>
          </tr>
        </tbody>
      );
    }

    function TableRowComponent({ data, index }) {
      return (
        <tr className='tr-template-element'>
          <td>
            {`${data.text} - ${index}`}
          </td>
        </tr>
      );
    }
  
    const tableBodyTemplateFunction: TemplateFunc = ({ data, index }) => {
      return (
        <TableBodyComponent
          data={data}
          index={index}
        />
      );
    };

    const tableRowTemplateFunction: TemplateFunc = ({ data, index }) => {
      return (
        <TableRowComponent
          data={data}
          index={index}
        />
      );
    };

    const { rerender } = render(
      <>
        <div className='div-container' />
        <table className='table-container'>
        </table>
        <table>
          <tbody className='tbody-container' />
        </table>
      </>
    );

    rerender(
      <>
        <div className='div-container' />
        <table className='table-container'>
        </table>
        <table>
          <tbody className='tbody-container' />
        </table>
        <TemplateWrapper
          key='1'
          componentKey='1'
          templateFactory={templateFunction}
          data={{ text: 'My template' }}
          index={1}
          onRendered={() => undefined}
          container={document.querySelector('.div-container')!}
          onRemoved={() => undefined}
        />
        <TemplateWrapper
          key='2'
          componentKey='2'
          templateFactory={tableBodyTemplateFunction}
          data={{ text: 'My template' }}
          index={1}
          onRendered={() => undefined}
          container={document.querySelector('.table-container')!}
          onRemoved={() => undefined}
        />
        <TemplateWrapper
          key='3'
          componentKey='3'
          templateFactory={tableRowTemplateFunction}
          data={{ text: 'My template' }}
          index={1}
          onRendered={() => undefined}
          container={document.querySelector('.tbody-container')!}
          onRemoved={() => undefined}
        />
      </>
    );

    expect(document.querySelector('.div-container')?.outerHTML)
      .toBe('<div class="div-container"><div class="template-element">My template - 1</div><div style="display: none;" class="__dx_react_guard_node__"></div></div>');
    expect(document.querySelector('.table-container')?.outerHTML)
      .toBe('<table class="table-container"><tbody class="tbody-template-element"><tr><td>My template - 1</td></tr></tbody><tbody style="display: none;" class="__dx_react_guard_node__"></tbody></table>');
    expect(document.querySelector('.tbody-container')?.outerHTML)
      .toBe('<tbody class="tbody-container"><tr class="tr-template-element"><td>My template - 1</td></tr><tr style="display: none;" class="__dx_react_guard_node__"></tr></tbody>');
  });

  it('adds removal listener for text templates', () => {
    const templateFunction: TemplateFunc = textTemplateFunction;

    const { rerender } = render(
      <>
        <div className='template-container' />
      </>
    );

    rerender(
      <>
        <div className='template-container' />
        <TemplateWrapper
          key='1'
          componentKey='1'
          templateFactory={templateFunction}
          data={{ text: 'My template' }}
          index={1}
          onRendered={() => undefined}
          container={document.querySelector('.template-container')!}
          onRemoved={() => undefined}
        />
      </>
    );

    expect(document.querySelector('.template-container')?.outerHTML)
      .toBe('<div class="template-container">My template - 1<div style="display: none;" class="__dx_react_guard_node__"></div><span style="display: none;" class=""></span></div>');
  });

  it('triggers onRemove when the element is removed', async () => {
    let onRemovedFired = false;

    const onRemoved = () => {
      onRemovedFired = true;
    };
  
    const templateFunction: TemplateFunc = getComponentTemplateFunction();

    const { rerender } = render(
      <>
        <div className='template-container' />
      </>
    );

    rerender(
      <>
        <div className='template-container' />
        <TemplateWrapper
          key='1'
          componentKey='1'
          templateFactory={templateFunction}
          data={{ text: 'My template' }}
          index={1}
          onRendered={() => undefined}
          container={document.querySelector('.template-container')!}
          onRemoved={onRemoved}
        />
      </>
    );
    
    await Promise.resolve();
    expect(onRemovedFired).toBeFalsy();

    events.triggerHandler(document.querySelector('.template-element')!, 'dxremove');

    await Promise.resolve();
    expect(onRemovedFired).toBeTruthy();
  });

  it('removes text templates when the removal listener is removed', async () => {
    let onRemovedFired = false;

    const onRemoved = () => {
      onRemovedFired = true;
    };

    const templateFunction: TemplateFunc = textTemplateFunction;

    const { rerender } = render(
      <>
        <div className='template-container' />
      </>
    );

    rerender(
      <>
        <div className='template-container' />
        <TemplateWrapper
          key='1'
          componentKey='1'
          templateFactory={templateFunction}
          data={{ text: 'My template' }}
          index={1}
          onRendered={() => undefined}
          container={document.querySelector('.template-container')!}
          onRemoved={onRemoved}
        />
      </>
    );

    await Promise.resolve();
    expect(onRemovedFired).toBeFalsy();

    const containerChildren = document.querySelector('.template-container')?.children!;

    for(var i = 0; i < containerChildren?.length; i++) {
      events.triggerHandler(containerChildren[i], 'dxremove');
    }

    await Promise.resolve();
    expect(onRemovedFired).toBeTruthy();
  });

  it('returns the element and hidden nodes to DOM on unmount to avoid upsetting React', () => {
    const templateFunction: TemplateFunc = getComponentTemplateFunction();

    const { rerender, unmount } = render(
      <>
        <div className='template-container' />
      </>
    );

    rerender(
      <>
        <div className='template-container' />
        <TemplateWrapper
          key='1'
          componentKey='1'
          templateFactory={templateFunction}
          data={{ text: 'My template' }}
          index={1}
          onRendered={() => undefined}
          container={document.querySelector('.template-container')!}
          onRemoved={() => undefined}
        />
      </>
    );

    const container = document.querySelector('.template-container')!;
    const children = container.children;

    for(var i = 0; i < children.length; i++) {
      dxRender(children[i]).remove();
    }

    expect(() => unmount()).not.toThrow();
    expect(container.children.length).toBe(0);
  });

  it('returns multiple template root elements to DOM on unmount to avoid upsetting React', () => {
    const templateFunction: TemplateFunc = getComponentTemplateFunction(void 0, true);

    const { rerender, unmount } = render(
      <>
        <div className='template-container' />
      </>
    );

    rerender(
      <>
        <div className='template-container' />
        <TemplateWrapper
          key='1'
          componentKey='1'
          templateFactory={templateFunction}
          data={{ text: 'My template' }}
          index={1}
          onRendered={() => undefined}
          container={document.querySelector('.template-container')!}
          onRemoved={() => undefined}
        />
      </>
    );

    const container = document.querySelector('.template-container')!;
    const children = container.children;

    for(var i = 0; i < children.length; i++) {
      dxRender(children[i]).remove();
    }

    expect(() => unmount()).not.toThrow();
    expect(container.children.length).toBe(0);
  });

  it('portals its component to the specified container', () => {
    const templateFunction: TemplateFunc = getComponentTemplateFunction();

    const { rerender } = render(
      <>
        <div className='template-container' />
      </>
    );

    rerender(
      <>
        <div className='template-container' />
        <TemplateWrapper
          key='1'
          componentKey='1'
          templateFactory={templateFunction}
          data={{ text: 'My template' }}
          index={1}
          onRendered={() => undefined}
          container={document.querySelector('.template-container')!}
          onRemoved={() => undefined}
        />
      </>
    );

    expect(document.querySelector('.template-container')?.querySelector('.template-element')).not.toBeNull();
  });
});