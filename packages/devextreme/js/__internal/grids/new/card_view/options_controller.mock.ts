import {
  OptionsControllerMock as OptionsControllerBaseMock,
} from '@ts/grids/new/grid_core/options_controller/options_controller_base.mock';

import type { DefaultOptions, Options } from './options';
import { getDefaultOptions } from './options';

export class OptionsControllerMock extends OptionsControllerBaseMock<
  Options, DefaultOptions
> {
  constructor(options: Options) {
    super(options, getDefaultOptions());
  }
}
