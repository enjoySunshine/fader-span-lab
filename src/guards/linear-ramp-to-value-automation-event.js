const isLinearRampToValueAutomationEvent = (automationEvent) => {
  return automationEvent.type === "linearRampToValue";
};
export {
  isLinearRampToValueAutomationEvent
};
