import { describe, expect, it } from '@jest/globals';

import { isOptionAffected, normalizeToolbarItems } from '../utils';

describe('normalizeToolbarItems', () => {
  describe('when only default items are specified', () => {
    it('should return default items', () => {
      expect(normalizeToolbarItems(
        [{ name: 'addCardButton' }],
        undefined,
        ['addCardButton'],
      )).toStrictEqual([{ name: 'addCardButton' }]);
    });
  });

  describe('when only custom items are specified', () => {
    it('should return processed custom items', () => {
      expect(normalizeToolbarItems(
        [],
        [{ name: 'customToolbarItem1' }],
        ['addCardButton'],
      )).toStrictEqual([{ name: 'customToolbarItem1', location: 'after' }]);
    });
  });

  describe('when default items and custom items are specified', () => {
    it('should return processed custom items', () => {
      expect(normalizeToolbarItems(
        [{ name: 'addCardButton' }],
        [{ name: 'customToolbarItem1' }],
        ['addCardButton'],
      )).toStrictEqual([{ name: 'customToolbarItem1', location: 'after' }]);
    });
  });

  describe('when custom items override default items', () => {
    it('should return default items merged with custom items', () => {
      expect(normalizeToolbarItems(
        [{ name: 'addCardButton', location: 'before' }],
        [{ name: 'addCardButton', location: 'after' }],
        ['addCardButton'],
      )).toStrictEqual([{ name: 'addCardButton', location: 'after' }]);
    });
  });

  describe('when default items are set in custom items', () => {
    it('should return both default and custom items', () => {
      expect(normalizeToolbarItems(
        [{ name: 'addCardButton', location: 'before' }],
        ['addCardButton', { name: 'customToolbarItem1' }],
        ['addCardButton'],
      )).toStrictEqual([
        { name: 'addCardButton', location: 'before' },
        { name: 'customToolbarItem1', location: 'after' },
      ]);
    });
  });

  describe('when there are no default items but they are specified in custom items', () => {
    it('should return processed default items', () => {
      expect(normalizeToolbarItems(
        [],
        ['addCardButton'],
        ['addCardButton'],
      )).toStrictEqual([{ name: 'addCardButton', location: 'after', visible: false }]);
    });
  });
});

describe('isOptionAffected', () => {
  const OPTION_NAMES = ['editing.allowAdding', 'editing.texts.addRow'];

  it('should return true when the option itself changes', () => {
    expect(isOptionAffected('editing.allowAdding', true, OPTION_NAMES)).toBe(true);
    expect(isOptionAffected('editing.texts.addRow', 'Add', OPTION_NAMES)).toBe(true);
  });

  it('should return false when an unrelated option changes', () => {
    expect(isOptionAffected('editing.allowUpdating', true, OPTION_NAMES)).toBe(false);
    expect(isOptionAffected('filterRow', { visible: true }, OPTION_NAMES)).toBe(false);
  });

  it('should return false when an option only shares a name prefix', () => {
    expect(isOptionAffected('editing.allow', true, OPTION_NAMES)).toBe(false);
    expect(isOptionAffected('editing.text', {}, OPTION_NAMES)).toBe(false);
  });

  it('should return true when a parent object contains the option', () => {
    expect(isOptionAffected('editing', { allowAdding: true }, OPTION_NAMES)).toBe(true);
    expect(isOptionAffected('editing.texts', { addRow: 'Add' }, OPTION_NAMES)).toBe(true);
  });

  it('should return false when a parent object does not contain the option', () => {
    expect(isOptionAffected('editing', { allowUpdating: true }, OPTION_NAMES)).toBe(false);
    expect(isOptionAffected('editing.texts', { editRow: 'Edit' }, OPTION_NAMES)).toBe(false);
  });

  it.each([null, undefined, true])('should return true when a parent is set to %s', (value) => {
    expect(isOptionAffected('editing', value, OPTION_NAMES)).toBe(true);
    expect(isOptionAffected('editing.texts', value, OPTION_NAMES)).toBe(true);
  });
});
