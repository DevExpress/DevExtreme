import { OptionsController } from '@ts/grids/new/grid_core/options_controller/options_controller_base';

import type { DefaultOptions, Options } from './options';

class CardViewOptionsController extends OptionsController<Options, DefaultOptions> {}

export { CardViewOptionsController as OptionsController };
