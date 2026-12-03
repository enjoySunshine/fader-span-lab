const isCancelAndHoldAutomationEvent = (automationEvent) => {
  return automationEvent.type === "cancelAndHold";
};
export {
  isCancelAndHoldAutomationEvent
};
