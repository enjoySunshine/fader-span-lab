import { AutomationEventList } from '../src/classes/automation-event-list.js'
import { createSetValueAutomationEvent } from '../src/functions/create-set-value-automation-event.js'
import { createLinearRampToValueAutomationEvent } from '../src/functions/create-linear-ramp-to-value-automation-event.js'
import { createExponentialRampToValueAutomationEvent } from '../src/functions/create-exponential-ramp-to-value-automation-event.js'
import { createSetTargetAutomationEvent } from '../src/functions/create-set-target-automation-event.js'

function sheet(fill, from, to) {
  const list = new AutomationEventList(0)
  fill(list)
  if (typeof list.sumValue !== 'function') return 'sum missing'
  return list.sumValue(from, to)
}

const hold = sheet((list) => {
  list.add(createSetValueAutomationEvent(5, 0))
}, 0, 3)
const slide = sheet((list) => {
  list.add(createSetValueAutomationEvent(2, 0))
  list.add(createLinearRampToValueAutomationEvent(8, 4))
}, 1, 3)
const rise = sheet((list) => {
  list.add(createSetValueAutomationEvent(2, 0))
  list.add(createExponentialRampToValueAutomationEvent(8, 4))
}, 1, 3)
const chase = sheet((list) => {
  list.add(createSetValueAutomationEvent(2, 0))
  list.add(createSetTargetAutomationEvent(8, 0, 1))
}, 1, 3)
console.log('hold', hold)
console.log('slide', slide)
console.log('rise', rise)
console.log('chase', chase)
if ([hold, slide, rise, chase].some((line) => String(line).includes('sum missing'))) console.log('sum missing')
