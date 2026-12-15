import type { DefaultOptions, Options } from '../options';
import { getDefaultOptions } from '../options';
import { OptionsControllerMock as OptionsControllerBaseMock } from './options_controller_base.mock';

export class OptionsControllerMock extends OptionsControllerBaseMock<
  Options, DefaultOptions
> {
  constructor(options: Options) {
    super(options, getDefaultOptions());
  }
}
