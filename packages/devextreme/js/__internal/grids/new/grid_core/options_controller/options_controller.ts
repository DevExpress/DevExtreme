import type { DefaultOptions, Options } from '../options';
import { OptionsController as OptionsControllerBase } from './options_controller_base';

class GridCoreOptionsController extends OptionsControllerBase<Options, DefaultOptions> {}

export { GridCoreOptionsController as OptionsController };
