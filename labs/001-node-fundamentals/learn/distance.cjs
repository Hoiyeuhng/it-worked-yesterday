module.exports = function describe(km, unit) {
  if (unit === 'km') return km + ' km';
  if (unit === 'mi') return (km / 1.609344).toFixed(1) + ' mi';
  throw new Error('Unsupported distance unit: ' + unit);
};
