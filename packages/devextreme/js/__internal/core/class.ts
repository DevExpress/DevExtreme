import errors from '@js/core/errors';
import { isWindow } from '@js/core/utils/type';

type Method = (...args: unknown[]) => unknown;

type Members = Record<string, unknown>;

interface Instance {
  constructor: LegacyClass;
  callBase?: unknown;
  ctor?: Method;
}

type Hook = (this: Instance) => void;

interface Mixin {
  [name: string]: unknown;
  ctor?: Hook;
  postCtor?: Hook;
}

interface ClassBase {
  (this: Instance, ...args: unknown[]): void;
  prototype: Members;
  parent?: ClassBase;
  _includedCtors?: Hook[];
  _includedPostCtors?: Hook[];
  inherit: (this: ClassBase, members?: Members) => LegacyClass;
  abstract: () => never;
  subclassOf?: (parentClass: ClassBase) => boolean;
}

interface LegacyClass extends ClassBase {
  parent: ClassBase;
  _includedCtors: Hook[];
  _includedPostCtors: Hook[];
  redefine: (members?: Members) => LegacyClass;
  include: (...args: Mixin[]) => LegacyClass;
  subclassOf: (parentClass: ClassBase) => boolean;
}

const wrapOverridden = function wrapOverridden(
  baseProto: Members,
  methodName: string,
  method: Method,
): Method {
  return function (this: Instance, ...args: unknown[]): unknown {
    const prevCallBase = this.callBase;
    this.callBase = baseProto[methodName];
    try {
      return method.apply(this, args);
    } finally {
      this.callBase = prevCallBase;
    }
  };
};

const clonePrototype = function clonePrototype(obj: ClassBase): Members {
  const func = function func(): void { };
  func.prototype = obj.prototype;
  // eslint-disable-next-line new-cap, @typescript-eslint/no-unsafe-return -- `new func()` is any
  return new func();
};

const redefine = function redefine(this: LegacyClass, members?: Members): LegacyClass {
  if (!members) {
    return this;
  }

  // eslint-disable-next-line guard-for-in, no-restricted-syntax -- inherited members are copied too
  for (const memberName in members) {
    const member = members[memberName];
    const overridden = typeof this.prototype[memberName] === 'function' && typeof member === 'function';
    this.prototype[memberName] = overridden
      // @ts-expect-error typeof narrows a member to Function, not to a call signature
      ? wrapOverridden(this.parent.prototype, memberName, member)
      : member;
  }

  return this;
};

const include = function include(this: LegacyClass, ...args: Mixin[]): LegacyClass {
  // NOTE: For ES6 classes. They don't have _includedCtors/_includedPostCtors
  // properties and get them from the ancestor class.
  const hasClassObjOwnProperty = Object.prototype.hasOwnProperty.bind(this);
  const isES6Class = !hasClassObjOwnProperty('_includedCtors') && !hasClassObjOwnProperty('_includedPostCtors');

  if (isES6Class) {
    this._includedCtors = this._includedCtors.slice(0);
    this._includedPostCtors = this._includedPostCtors.slice(0);
  }

  for (const argument of args) {
    if (argument.ctor) {
      this._includedCtors.push(argument.ctor);
    }
    if (argument.postCtor) {
      this._includedPostCtors.push(argument.postCtor);
    }

    // eslint-disable-next-line no-restricted-syntax
    for (const name in argument) {
      if (name === 'ctor' || name === 'postCtor' || name === 'default') {
        // eslint-disable-next-line no-continue -- an inverted if exceeds max-depth
        continue;
      }
      /// #DEBUG
      if (name in this.prototype) {
        throw errors.Error('E0002', name);
      }
      /// #ENDDEBUG
      this.prototype[name] = argument[name];
    }
  }

  return this;
};

const subclassOf = function subclassOf(this: LegacyClass, parentClass: ClassBase): boolean {
  const hasParentProperty = Object.prototype.hasOwnProperty.bind(this)('parent');
  const isES6Class = !hasParentProperty && this.parent;

  if (isES6Class) {
    const baseClass: LegacyClass = Object.getPrototypeOf(this);

    return baseClass === parentClass || baseClass.subclassOf(parentClass);
  }
  if (this.parent === parentClass) {
    return true;
  }

  if (!this.parent?.subclassOf) {
    return false;
  }

  return this.parent.subclassOf(parentClass);
};

const abstract = function abstract(): never {
  throw errors.Error('E0001');
};

const classImpl = function classImpl(): void { };

classImpl.inherit = function (this: ClassBase, members?: Members): LegacyClass {
  const inheritor = function inheritor(this: Instance, ...args: unknown[]): void {
    if (!this || isWindow(this) || typeof this.constructor !== 'function') {
      throw errors.Error('E0003');
    }

    const { ctor } = this;
    const includedCtors = this.constructor._includedCtors;
    const includedPostCtors = this.constructor._includedPostCtors;

    for (const includedCtor of includedCtors) {
      includedCtor.call(this);
    }

    if (ctor) {
      ctor.apply(this, args);
    }

    for (const includedPostCtor of includedPostCtors) {
      includedPostCtor.call(this);
    }
  };

  inheritor.prototype = clonePrototype(this);

  Object.setPrototypeOf(inheritor, this);

  inheritor.inherit = this.inherit;
  inheritor.abstract = abstract;
  inheritor.redefine = redefine;
  inheritor.include = include;
  inheritor.subclassOf = subclassOf;

  inheritor.parent = this;
  inheritor._includedCtors = this._includedCtors ? this._includedCtors.slice(0) : [];
  inheritor._includedPostCtors = this._includedPostCtors ? this._includedPostCtors.slice(0) : [];
  inheritor.prototype.constructor = inheritor;

  inheritor.redefine(members);

  return inheritor;
};

classImpl.abstract = abstract;

export default classImpl;
