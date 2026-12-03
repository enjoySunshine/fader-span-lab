const isExponentialRampToValueAutomationEvent = (automationEvent) => {
  return automationEvent.type === "exponentialRampToValue";
};
export {
  isExponentialRampToValueAutomationEvent
};
