import errors from '@js/core/errors';
// eslint-disable-next-line import/no-extraneous-dependencies
import Globalize from 'globalize';

if (Globalize?.load) {
  errors.log('W0000', 'Globalize', '27.1', 'Use Intl instead');
}
