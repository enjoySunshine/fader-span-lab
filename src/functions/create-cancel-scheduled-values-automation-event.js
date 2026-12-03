const createCancelScheduledValuesAutomationEvent = (cancelTime) => {
  return { cancelTime, type: "cancelScheduledValues" };
};
export {
  createCancelScheduledValuesAutomationEvent
};
