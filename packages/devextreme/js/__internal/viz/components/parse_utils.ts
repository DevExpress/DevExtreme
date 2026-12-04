/* eslint-disable func-names */

import type { ChartsDataType } from '@js/common/charts';
import { noop } from '@ts/core/utils/common';
import { dateSerialization } from '@ts/core/utils/date_serialization';
import { isDefined } from '@ts/core/utils/type';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';

type DataValue = string | number | Date | null | undefined;

type Parser = (val: ThemeValue) => ThemeValue;

const parsers: Partial<Record<string, Parser>> = {
  string(val: DataValue): string | null | undefined {
    return isDefined(val) ? `${val}` : val;
  },

  numeric(val: DataValue): number | null | undefined {
    if (!isDefined(val)) {
      return val;
    }

    let parsedVal: number | undefined = Number(val);
    if (isNaN(parsedVal)) {
      parsedVal = undefined;
    }
    return parsedVal;
  },

  datetime(val: DataValue): Date | null | undefined {
    if (!isDefined(val)) {
      return val;
    }

    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let parsedVal: Date | string | undefined;
    const numVal = Number(val);
    if (!isNaN(numVal)) {
      parsedVal = new Date(numVal);
    } else {
      parsedVal = dateSerialization.deserializeDate(val);
    }
    if (isNaN(Number(parsedVal))) {
      parsedVal = undefined;
    }
    return parsedVal as Date | undefined;
  },
};

export function correctValueType(type: unknown): ChartsDataType | '' {
  return type === 'numeric' || type === 'datetime' || type === 'string' ? type : '';
}

export const getParser = function (valueType: unknown): Parser {
  return parsers[correctValueType(valueType)] || noop;
};

/// #DEBUG
export { parsers };
/// #ENDDEBUG
