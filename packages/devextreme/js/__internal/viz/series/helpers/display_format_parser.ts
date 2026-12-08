import { formatDate, formatNumber } from '@ts/core/localization';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';

const startPlaceHolderChar = '{';
const endPlaceHolderChar = '}';
const placeholderFormatDelimiter = ':';

function formatValue(value: ThemeValue, format: string): ThemeValue {
  if (format) {
    if (value instanceof Date) { return formatDate(value, format); }
    if (typeof value === 'number') { return formatNumber(value, format); }
  }
  return value;
}

function getValueByPlaceHolder(
  placeHolder: string,
  pointInfo: Record<string, ThemeValue>,
): ThemeValue {
  let placeHolderKey = placeHolder;
  let customFormat = '';
  const customFormatIndex = placeHolderKey.indexOf(placeholderFormatDelimiter);
  if (customFormatIndex > 0) {
    customFormat = placeHolderKey.substr(customFormatIndex + 1);
    placeHolderKey = placeHolderKey.substr(0, customFormatIndex);
  }
  return formatValue(pointInfo[placeHolderKey], customFormat);
}

export function processDisplayFormat(
  displayFormat: string,
  pointInfo: Record<string, ThemeValue>,
): string {
  let actualText = displayFormat;
  let continueProcess = true;

  while (continueProcess) {
    const startBracketIndex = actualText.indexOf(startPlaceHolderChar);
    const endBracketIndex = actualText.indexOf(endPlaceHolderChar);

    if (startBracketIndex >= 0 && endBracketIndex > 0) {
      const placeHolder = actualText.substring(startBracketIndex + 1, endBracketIndex);
      const value = getValueByPlaceHolder(placeHolder, pointInfo);
      actualText = actualText.substr(0, startBracketIndex)
        + value
        + actualText.substr(endBracketIndex + 1);
    } else {
      continueProcess = false;
    }
  }
  return actualText;
}
