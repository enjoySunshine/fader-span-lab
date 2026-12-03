const createCancelAndHoldAutomationEvent = (cancelTime) => {
  return { cancelTime, type: "cancelAndHold" };
};
export {
  createCancelAndHoldAutomationEvent
};
