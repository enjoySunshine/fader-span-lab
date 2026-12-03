import { interpolateValue } from "./interpolate-value.js";
const getValueCurveValueAtTime = (time, { duration, startTime, values }) => {
  const theoreticIndex = (time - startTime) / duration * (values.length - 1);
  return interpolateValue(values, theoreticIndex);
};
export {
  getValueCurveValueAtTime
};
