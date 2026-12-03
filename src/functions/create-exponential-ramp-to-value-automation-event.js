const createExponentialRampToValueAutomationEvent = (value, endTime) => {
  return { endTime, type: "exponentialRampToValue", value };
};
export {
  createExponentialRampToValueAutomationEvent
};
