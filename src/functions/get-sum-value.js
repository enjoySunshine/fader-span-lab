import { getEndTimeAndValueOfPreviousAutomationEvent } from "./get-end-time-and-value-of-previous-automation-event.js";
import { getEventTime } from "./get-event-time.js";
import { getValueCurveValueAtTime } from "./get-value-curve-value-at-time.js";
import { getValueOfAutomationEventAtIndexAtTime } from "./get-value-of-automation-event-at-index-at-time.js";
import { isAnyRampToValueAutomationEvent } from "../guards/any-ramp-to-value-automation-event.js";
import { isExponentialRampToValueAutomationEvent } from "../guards/exponential-ramp-to-value-automation-event.js";
import { isLinearRampToValueAutomationEvent } from "../guards/linear-ramp-to-value-automation-event.js";
import { isSetTargetAutomationEvent } from "../guards/set-target-automation-event.js";
import { isSetValueAutomationEvent } from "../guards/set-value-automation-event.js";
import { isSetValueCurveAutomationEvent } from "../guards/set-value-curve-automation-event.js";

// The area under a linear segment v(t) = valueAtStartTime + slope * (t - startTime).
const getLinearRampSumValue = (from, to, startTime, valueAtStartTime, endTime, value) => {
  const span = endTime - startTime;
  const slope = (value - valueAtStartTime) / span;
  const intercept = valueAtStartTime - slope * startTime;
  return intercept * (to - from) + slope * 0.5 * (to * to - from * from);
};

// The area under the exponential segment used by getExponentialRampValueAtTime:
// v(t) = valueAtStartTime * (value / valueAtStartTime) ** ((t - startTime) / (endTime - startTime)).
const getExponentialRampSumValue = (from, to, startTime, valueAtStartTime, endTime, value) => {
  if (valueAtStartTime === value) {
    return value * (to - from);
  }
  const hasSameSign = (0 < valueAtStartTime && 0 < value) || (valueAtStartTime < 0 && value < 0);
  if (!hasSameSign) {
    // getExponentialRampValueAtTime falls back to the start value until the end instant.
    return valueAtStartTime * (to - from);
  }
  const span = endTime - startTime;
  const ratio = value / valueAtStartTime;
  const coefficient = (valueAtStartTime * span) / Math.log(ratio);
  const powerAt = (time) => ratio ** ((time - startTime) / span);
  return coefficient * (powerAt(to) - powerAt(from));
};

// The area under a setTarget approach:
// v(t) = target + (valueAtStartTime - target) * exp((startTime - t) / timeConstant).
const getSetTargetSumValue = (from, to, valueAtStartTime, { startTime, target, timeConstant }) => {
  const approachSum = timeConstant * (
    Math.exp((startTime - from) / timeConstant) - Math.exp((startTime - to) / timeConstant)
  );
  return target * (to - from) + (valueAtStartTime - target) * approachSum;
};

// A setValueCurve is piecewise linear between its samples, so the area is the sum of trapezoids.
const getCurveKnotValue = (time, automationEvent) => {
  const { duration, startTime, values } = automationEvent;
  const endTime = startTime + duration;
  // Match AutomationEventList.getValue: outside the curve span the end samples are held.
  // Clamping here also keeps the index in range when the end knot rounds past the last sample.
  if (time <= startTime) {
    return values[0];
  }
  if (time >= endTime) {
    return values[values.length - 1];
  }
  return getValueCurveValueAtTime(time, automationEvent);
};

const getValueCurveSumValue = (from, to, automationEvent) => {
  const { duration, startTime, values } = automationEvent;
  const endTime = startTime + duration;
  let sum = 0;

  const curveStart = Math.max(from, startTime);
  const curveEnd = Math.min(to, endTime);
  if (curveEnd > curveStart) {
    const sampleTime = (index) => startTime + (index / (values.length - 1)) * duration;
    const knots = [curveStart, curveEnd];
    for (let index = 1; index < values.length - 1; index += 1) {
      const sample = sampleTime(index);
      if (sample > curveStart && sample < curveEnd) {
        knots.push(sample);
      }
    }
    knots.sort((left, right) => left - right);
    for (let index = 0; index < knots.length - 1; index += 1) {
      const left = knots[index];
      const right = knots[index + 1];
      const leftValue = getCurveKnotValue(left, automationEvent);
      const rightValue = getCurveKnotValue(right, automationEvent);
      sum += ((leftValue + rightValue) / 2) * (right - left);
    }
  }

  // After the curve ends the list holds its last sample value.
  if (to > endTime) {
    sum += values[values.length - 1] * (to - Math.max(from, endTime));
  }
  // Before the curve starts its first sample is the active value.
  if (from < startTime) {
    sum += values[0] * (Math.min(to, startTime) - from);
  }

  return sum;
};

// Resolve the kind of curve active at a time, using the same event ordering and guards as
// AutomationEventList.getValue so the integrated segments stay in sync with the sampled value.
const getSegmentAtTime = (automationEvents, time, defaultValue) => {
  if (automationEvents.length === 0) {
    return { kind: "constant", value: defaultValue };
  }
  const indexOfNextEvent = automationEvents.findIndex((automationEvent) => getEventTime(automationEvent) > time);
  const nextAutomationEvent = automationEvents[indexOfNextEvent];
  const indexOfCurrentEvent = (indexOfNextEvent === -1 ? automationEvents.length : indexOfNextEvent) - 1;
  const currentAutomationEvent = automationEvents[indexOfCurrentEvent];

  if (
    currentAutomationEvent !== void 0 &&
    isSetTargetAutomationEvent(currentAutomationEvent) &&
    (nextAutomationEvent === void 0 ||
      !isAnyRampToValueAutomationEvent(nextAutomationEvent) ||
      nextAutomationEvent.insertTime > time)
  ) {
    return {
      kind: "setTarget",
      automationEvent: currentAutomationEvent,
      valueAtStartTime: getValueOfAutomationEventAtIndexAtTime(
        automationEvents,
        indexOfCurrentEvent - 1,
        currentAutomationEvent.startTime,
        defaultValue
      )
    };
  }

  if (
    currentAutomationEvent !== void 0 &&
    isSetValueAutomationEvent(currentAutomationEvent) &&
    (nextAutomationEvent === void 0 || !isAnyRampToValueAutomationEvent(nextAutomationEvent))
  ) {
    return { kind: "constant", value: currentAutomationEvent.value };
  }

  if (
    currentAutomationEvent !== void 0 &&
    isSetValueCurveAutomationEvent(currentAutomationEvent) &&
    (nextAutomationEvent === void 0 ||
      !isAnyRampToValueAutomationEvent(nextAutomationEvent) ||
      currentAutomationEvent.startTime + currentAutomationEvent.duration > time)
  ) {
    return { kind: "setValueCurve", automationEvent: currentAutomationEvent };
  }

  if (
    currentAutomationEvent !== void 0 &&
    isAnyRampToValueAutomationEvent(currentAutomationEvent) &&
    (nextAutomationEvent === void 0 || !isAnyRampToValueAutomationEvent(nextAutomationEvent))
  ) {
    return { kind: "constant", value: currentAutomationEvent.value };
  }

  if (nextAutomationEvent !== void 0 && isExponentialRampToValueAutomationEvent(nextAutomationEvent)) {
    const [startTime, valueAtStartTime] = getEndTimeAndValueOfPreviousAutomationEvent(
      automationEvents,
      indexOfCurrentEvent,
      currentAutomationEvent,
      nextAutomationEvent,
      defaultValue
    );
    return {
      kind: "exponentialRamp",
      startTime,
      valueAtStartTime,
      endTime: nextAutomationEvent.endTime,
      value: nextAutomationEvent.value
    };
  }

  if (nextAutomationEvent !== void 0 && isLinearRampToValueAutomationEvent(nextAutomationEvent)) {
    const [startTime, valueAtStartTime] = getEndTimeAndValueOfPreviousAutomationEvent(
      automationEvents,
      indexOfCurrentEvent,
      currentAutomationEvent,
      nextAutomationEvent,
      defaultValue
    );
    return {
      kind: "linearRamp",
      startTime,
      valueAtStartTime,
      endTime: nextAutomationEvent.endTime,
      value: nextAutomationEvent.value
    };
  }

  return { kind: "constant", value: defaultValue };
};

// Integrate the fader value (the area "covered" by the fader) from `from` beat to `to` beat.
// The interval is split at every event knot and each piece is integrated with its exact primitive.
const getSumValue = (automationEvents, from, to, defaultValue) => {
  if (from === to) {
    return 0;
  }
  if (from > to) {
    return -getSumValue(automationEvents, to, from, defaultValue);
  }

  const breakpoints = new Set([from, to]);
  for (const automationEvent of automationEvents) {
    breakpoints.add(getEventTime(automationEvent));
    if (isSetValueCurveAutomationEvent(automationEvent)) {
      breakpoints.add(automationEvent.startTime + automationEvent.duration);
    }
  }
  const times = [...breakpoints].filter((time) => Number.isFinite(time)).sort((left, right) => left - right);

  let sum = 0;
  for (let index = 0; index < times.length - 1; index += 1) {
    const left = times[index];
    const right = times[index + 1];
    if (right <= from || left >= to) {
      continue;
    }
    const cellFrom = Math.max(left, from);
    const cellTo = Math.min(right, to);
    if (cellTo <= cellFrom) {
      continue;
    }

    const segment = getSegmentAtTime(automationEvents, (cellFrom + cellTo) / 2, defaultValue);
    if (segment.kind === "constant") {
      sum += segment.value * (cellTo - cellFrom);
    } else if (segment.kind === "linearRamp") {
      sum += getLinearRampSumValue(
        cellFrom,
        cellTo,
        segment.startTime,
        segment.valueAtStartTime,
        segment.endTime,
        segment.value
      );
    } else if (segment.kind === "exponentialRamp") {
      sum += getExponentialRampSumValue(
        cellFrom,
        cellTo,
        segment.startTime,
        segment.valueAtStartTime,
        segment.endTime,
        segment.value
      );
    } else if (segment.kind === "setTarget") {
      sum += getSetTargetSumValue(cellFrom, cellTo, segment.valueAtStartTime, segment.automationEvent);
    } else if (segment.kind === "setValueCurve") {
      sum += getValueCurveSumValue(cellFrom, cellTo, segment.automationEvent);
    }
  }

  return sum;
};

export {
  getSumValue
};
