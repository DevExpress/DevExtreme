import { projection } from '@ts/viz/vector_map/projection.main';

const { PI } = Math;
const PI_DIV_4 = PI / 4;
const GEO_LON_BOUND = 180;
const GEO_LAT_BOUND = 90;
const RADIANS = PI / 180;

const MERCATOR_LAT_BOUND = (2 * Math.atan(Math.exp(PI)) - PI / 2) / RADIANS;
const MILLER_LAT_BOUND = (2.5 * Math.atan(Math.exp(0.8 * PI)) - 0.625 * PI) / RADIANS;

function clamp(value, threshold): number {
  return Math.max(Math.min(value, +threshold), -threshold);
}

// https://en.wikipedia.org/wiki/Mercator_projection
projection.add('mercator', projection({
  aspectRatio: 1,

  to(coordinates) {
    return [
      coordinates[0] / GEO_LON_BOUND,
      Math.log(Math.tan(PI_DIV_4 + (clamp(coordinates[1], MERCATOR_LAT_BOUND) * RADIANS) / 2)) / PI,
    ];
  },

  from(coordinates) {
    return [
      coordinates[0] * GEO_LON_BOUND,
      (2 * Math.atan(Math.exp(coordinates[1] * PI)) - PI / 2) / RADIANS,
    ];
  },
}));

// https://en.wikipedia.org/wiki/Equirectangular_projection
projection.add('equirectangular', projection({
  aspectRatio: 2,

  to(coordinates) {
    return [
      coordinates[0] / GEO_LON_BOUND,
      coordinates[1] / GEO_LAT_BOUND,
    ];
  },

  from(coordinates) {
    return [
      coordinates[0] * GEO_LON_BOUND,
      coordinates[1] * GEO_LAT_BOUND,
    ];
  },
}));

// https://en.wikipedia.org/wiki/Lambert_cylindrical_equal-area_projection
projection.add('lambert', projection({
  aspectRatio: 2,

  to(coordinates) {
    return [
      coordinates[0] / GEO_LON_BOUND,
      Math.sin(clamp(coordinates[1], GEO_LAT_BOUND) * RADIANS),
    ];
  },

  from(coordinates) {
    return [
      coordinates[0] * GEO_LON_BOUND,
      Math.asin(clamp(coordinates[1], 1)) / RADIANS,
    ];
  },
}));

// https://en.wikipedia.org/wiki/Miller_cylindrical_projection
projection.add('miller', projection({
  aspectRatio: 1,

  to(coordinates) {
    return [
      coordinates[0] / GEO_LON_BOUND,
      (1.25 * Math.log(
        Math.tan(PI_DIV_4 + clamp(coordinates[1], MILLER_LAT_BOUND) * RADIANS * 0.4),
      )) / PI,
    ];
  },

  from(coordinates) {
    return [
      coordinates[0] * GEO_LON_BOUND,
      (2.5 * Math.atan(Math.exp(0.8 * coordinates[1] * PI)) - 0.625 * PI) / RADIANS,
    ];
  },
}));

export { projection };
