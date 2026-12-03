const isCancelScheduledValuesAutomationEvent = (automationEvent) => {
  return automationEvent.type === "cancelScheduledValues";
};
export {
  isCancelScheduledValuesAutomationEvent
};
