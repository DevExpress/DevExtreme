Error.stackTraceLimit = Infinity;

require('core-js/es6');
require('core-js/client/shim.min');
require('reflect-metadata');

require('zone.js');
require('zone.js/testing');

__karma__.loaded = function () {};

const core = require('@angular/core');

class ZoneChangeDetectionTestingModule {}
core.NgModule({
  providers: [core.provideZoneChangeDetection()],
})(ZoneChangeDetectionTestingModule);

module.exports = { ZoneChangeDetectionTestingModule };
