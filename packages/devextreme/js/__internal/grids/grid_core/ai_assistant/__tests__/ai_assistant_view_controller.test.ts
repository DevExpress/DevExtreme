import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { ACTIVE_STATE_CLASS } from '@ts/core/widget/widget';
import type { ToolbarItem, ToolbarItemProvider } from '@ts/grids/grid_core/header_panel/types';

import type { InternalGrid } from '../../types';
import { AIAssistantViewController } from '../ai_assistant_view_controller';
import { AI_ASSISTANT_BUTTON_NAME } from '../const';

interface MockVisibilityChangedCallback {
  add: jest.Mock;
  remove: jest.Mock;
  fire: jest.Mock;
}

interface MockAIAssistantView {
  toggle: jest.Mock<() => Promise<boolean>>;
  hide: jest.Mock<() => Promise<boolean>>;
  isShown: jest.Mock<() => boolean>;
  visibilityChanged: MockVisibilityChangedCallback;
}

interface MockHeaderPanel {
  registerToolbarItem: jest.Mock;
  refreshToolbarByItem: jest.Mock;
  getToolbarButtonClass: jest.Mock<(specificClass?: string) => string>;
}

const createMockAIAssistantView = (): MockAIAssistantView => ({
  toggle: jest.fn<() => Promise<boolean>>().mockResolvedValue(true),
  hide: jest.fn<() => Promise<boolean>>().mockResolvedValue(true),
  isShown: jest.fn<() => boolean>().mockReturnValue(false),
  visibilityChanged: {
    add: jest.fn(),
    remove: jest.fn(),
    fire: jest.fn(),
  },
});

const createMockHeaderPanel = (): MockHeaderPanel => ({
  registerToolbarItem: jest.fn(),
  refreshToolbarByItem: jest.fn(),
  getToolbarButtonClass: jest.fn(
    (specificClass?: string) => `dx-datagrid-toolbar-button${specificClass ? ` ${specificClass}` : ''}`,
  ),
});

const createAIAssistantViewController = (
  options: Record<string, unknown> = {},
): {
  controller: AIAssistantViewController;
  mockView: MockAIAssistantView;
  mockHeaderPanel: MockHeaderPanel;
} => {
  const mockView = createMockAIAssistantView();
  const mockHeaderPanel = createMockHeaderPanel();

  const mockComponent = {
    NAME: 'dxDataGrid',
    _views: {
      aiAssistantView: mockView,
      headerPanel: mockHeaderPanel,
    },
    _controllers: {},
    option(name?: string) {
      if (name !== undefined) {
        return options[name];
      }
      return options;
    },
  };

  const controller = new AIAssistantViewController(mockComponent as unknown as InternalGrid);
  controller.init();

  return { controller, mockView, mockHeaderPanel };
};

describe('AIAssistantViewController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('init', () => {
    it('should get aiAssistantView reference', () => {
      const { controller } = createAIAssistantViewController();

      expect(controller).toBeDefined();
    });
  });

  describe('toolbar item provider', () => {
    const callProvider = (mockHeaderPanel: MockHeaderPanel): ToolbarItem | undefined => {
      const provider = mockHeaderPanel.registerToolbarItem.mock.calls[0][1] as ToolbarItemProvider;

      return provider();
    };

    it('should register the provider once on init', () => {
      const { mockHeaderPanel } = createAIAssistantViewController();

      expect(mockHeaderPanel.registerToolbarItem).toHaveBeenCalledTimes(1);
      expect(mockHeaderPanel.registerToolbarItem).toHaveBeenCalledWith(
        AI_ASSISTANT_BUTTON_NAME,
        expect.any(Function),
      );
    });

    it('should return nothing while aiAssistant.enabled is false', () => {
      const { mockHeaderPanel } = createAIAssistantViewController({ 'aiAssistant.enabled': false });

      expect(callProvider(mockHeaderPanel)).toBeUndefined();
    });

    it('should return the button once aiAssistant.enabled is true', () => {
      const options: Record<string, unknown> = { 'aiAssistant.enabled': false };
      const { mockHeaderPanel } = createAIAssistantViewController(options);

      options['aiAssistant.enabled'] = true;

      expect(callProvider(mockHeaderPanel)).toEqual(expect.objectContaining({
        name: AI_ASSISTANT_BUTTON_NAME,
        widget: 'dxButton',
      }));
    });

    it('should mark the button active while the popup is shown', () => {
      const { mockHeaderPanel, mockView } = createAIAssistantViewController({
        'aiAssistant.enabled': true,
      });

      mockView.isShown.mockReturnValue(true);

      const item = callProvider(mockHeaderPanel);

      expect(item?.options?.elementAttr?.class).toContain(ACTIVE_STATE_CLASS);
    });
  });

  describe('toggle', () => {
    it('should delegate to aiAssistantView toggle', async () => {
      const { controller, mockView } = createAIAssistantViewController({
        'aiAssistant.enabled': true,
      });

      await controller.toggle();

      expect(mockView.toggle).toHaveBeenCalledTimes(1);
    });
  });

  describe('visibilityChanged subscription', () => {
    it('should subscribe to aiAssistantView.visibilityChanged on init', () => {
      const { mockView } = createAIAssistantViewController();

      expect(mockView.visibilityChanged.add).toHaveBeenCalledTimes(1);
      expect(mockView.visibilityChanged.add).toHaveBeenCalledWith(expect.any(Function));
    });

    it('should call remove before add to prevent duplicate subscriptions', () => {
      const { mockView } = createAIAssistantViewController();

      const removeOrder = mockView.visibilityChanged.remove.mock.invocationCallOrder[0];
      const addOrder = mockView.visibilityChanged.add.mock.invocationCallOrder[0];

      expect(mockView.visibilityChanged.remove).toHaveBeenCalledTimes(1);
      expect(mockView.visibilityChanged.remove).toHaveBeenCalledWith(expect.any(Function));
      expect(removeOrder).toBeLessThan(addOrder);
    });

    it('should use the same handler reference for remove and add', () => {
      const { mockView } = createAIAssistantViewController();

      const removedHandler = mockView.visibilityChanged.remove.mock.calls[0][0];
      const addedHandler = mockView.visibilityChanged.add.mock.calls[0][0];

      expect(removedHandler).toBe(addedHandler);
    });
  });

  describe('optionChanged', () => {
    it('should set handled to true for aiAssistant.enabled option', () => {
      const { controller } = createAIAssistantViewController();

      const args = {
        name: 'aiAssistant' as const,
        fullName: 'aiAssistant.enabled' as const,
        value: true,
        previousValue: false,
        handled: false,
      };

      controller.optionChanged(args);

      expect(args.handled).toBe(true);
    });

    it('should set handled to true for aiAssistant.title option', () => {
      const { controller } = createAIAssistantViewController();

      const args = {
        name: 'aiAssistant' as const,
        fullName: 'aiAssistant.title' as const,
        value: 'New Title',
        previousValue: 'Old Title',
        handled: false,
      };

      controller.optionChanged(args);

      expect(args.handled).toBe(true);
    });

    it('should not set handled for other aiAssistant sub-options', () => {
      const { controller } = createAIAssistantViewController();

      const args = {
        name: 'aiAssistant' as const,
        fullName: 'aiAssistant.popup' as const,
        value: {},
        previousValue: undefined,
        handled: false,
      };

      controller.optionChanged(args);

      expect(args.handled).toBe(false);
    });

    it('should refresh the toolbar button when aiAssistant.enabled changes to false', () => {
      const { controller, mockHeaderPanel } = createAIAssistantViewController({
        'aiAssistant.enabled': true,
      });

      controller.optionChanged({
        name: 'aiAssistant' as const,
        fullName: 'aiAssistant.enabled' as const,
        value: false,
        previousValue: true,
        handled: false,
      });

      expect(mockHeaderPanel.refreshToolbarByItem).toHaveBeenCalledWith(AI_ASSISTANT_BUTTON_NAME);
    });

    it('should refresh the toolbar button when aiAssistant.enabled changes to true', () => {
      const { controller, mockHeaderPanel } = createAIAssistantViewController({
        'aiAssistant.enabled': false,
      });

      controller.optionChanged({
        name: 'aiAssistant' as const,
        fullName: 'aiAssistant.enabled' as const,
        value: true,
        previousValue: false,
        handled: false,
      });

      expect(mockHeaderPanel.refreshToolbarByItem).toHaveBeenCalledWith(AI_ASSISTANT_BUTTON_NAME);
    });

    it('should set handled to true when object value contains enabled', () => {
      const options: Record<string, unknown> = { 'aiAssistant.enabled': false };
      const { controller, mockHeaderPanel } = createAIAssistantViewController(options);

      options['aiAssistant.enabled'] = true;

      const args = {
        name: 'aiAssistant' as const,
        fullName: 'aiAssistant' as const,
        value: { enabled: true },
        previousValue: { enabled: false },
        handled: false,
      };

      controller.optionChanged(args);

      expect(args.handled).toBe(true);
      expect(mockHeaderPanel.refreshToolbarByItem).toHaveBeenCalledWith(AI_ASSISTANT_BUTTON_NAME);
    });

    it('should set handled to true when object value contains title', () => {
      const options: Record<string, unknown> = { 'aiAssistant.enabled': true };
      const { controller, mockHeaderPanel } = createAIAssistantViewController(options);

      const args = {
        name: 'aiAssistant' as const,
        fullName: 'aiAssistant' as const,
        value: { title: 'New title', chat: { speechToTextEnabled: false } },
        previousValue: { title: 'Old title' },
        handled: false,
      };

      controller.optionChanged(args);

      expect(args.handled).toBe(true);
      expect(mockHeaderPanel.refreshToolbarByItem).toHaveBeenCalledWith(AI_ASSISTANT_BUTTON_NAME);
    });

    it('should not set handled when object value contains only chat/popup options', () => {
      const { controller } = createAIAssistantViewController();

      const args = {
        name: 'aiAssistant' as const,
        fullName: 'aiAssistant' as const,
        value: { chat: { speechToTextEnabled: false, showMessageTimestamp: true } },
        previousValue: {},
        handled: false,
      };

      controller.optionChanged(args);

      expect(args.handled).toBe(false);
    });
  });
});
