import type { ChangedOptionInfo } from '@js/common/core/events';
import type { Action, Template } from '@ts/grids/new/grid_core/types';
import type { ComponentType } from 'inferno';

export type OwnProperty<T, TPropName extends string> = TPropName extends keyof Required<T>
  ? Required<T>[TPropName]
  : unknown;

export type PropertyTypeBase<T, TProp extends string> = TProp extends `${infer TOwnProp}.${infer TNestedProps}`
  ? PropertyTypeBase<OwnProperty<T, TOwnProp>, TNestedProps>
  : OwnProperty<T, TProp>;

export type PropertyType<
  TProps,
  TProp extends string,
> = unknown extends PropertyTypeBase<TProps, TProp>
  ? unknown
  : PropertyTypeBase<TProps, TProp> | undefined;

type DefinedKeys<T> = {
  [TName in keyof T]-?: undefined extends T[TName] ? never : TName;
}[keyof T];

type WithDefaultKeys<TValue, TDefault> = TValue
  & Required<Pick<TValue, DefinedKeys<TDefault> & keyof TValue>>;

type MergedWithDefault<TValue, TDefault> = TValue extends
readonly unknown[] | ((...args: never[]) => unknown)
  ? TValue | TDefault
  : TValue extends object
    ? WithDefaultKeys<TValue, TDefault>
    : TValue | TDefault;

export type PropertyWithDefaults<
  TProps,
  TDefaults,
  TProp extends string,
> = unknown extends PropertyType<TDefaults, TProp>
  ? PropertyType<TProps, TProp>
  : MergedWithDefault<NonNullable<PropertyType<TProps, TProp>>, PropertyTypeBase<TDefaults, TProp>>;

export type TemplateProperty<
  TProps,
  TProp extends string,
> = NonNullable<PropertyType<TProps, TProp>> extends Template<infer TTemplateProps>
  ? ComponentType<TTemplateProps> | undefined
  : unknown;

export type ActionProperty<
  TProps,
  TProp extends string,
> = NonNullable<PropertyType<TProps, TProp>> extends Action<infer TActionArgs>
  ? (args: TActionArgs) => void
  : unknown;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface InternalOptionsState<TProps extends Record<string, any>> {
  options: TProps;
  changes: ChangedOptionInfo | null;
}

export interface OptionWithChanges<TPropValue> {
  value: TPropValue;
  changes: ChangedOptionInfo | null;
}
