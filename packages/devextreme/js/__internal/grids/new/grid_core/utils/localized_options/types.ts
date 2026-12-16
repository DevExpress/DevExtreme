import type { defaultMessages } from '@ts/core/localization/default_messages';

export type MessageKey = keyof (typeof defaultMessages)['en'];

export interface LocalizedOptions {
  [name: string]: MessageKey | LocalizedOptions;
}

type ResolvedLocalizedValue<T> = T extends string ? string : ResolvedLocalizedOptions<T>;

export type ResolvedLocalizedOptions<T> = {
  [TName in keyof T]: ResolvedLocalizedValue<T[TName]>;
};
