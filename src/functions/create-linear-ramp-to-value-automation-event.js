const createLinearRampToValueAutomationEvent = (value, endTime) => {
  return { endTime, type: "linearRampToValue", value };
};
export {
  createLinearRampToValueAutomationEvent
};
