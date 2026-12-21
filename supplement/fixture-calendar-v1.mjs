// Test fixtures only. Tomorrow in Europe/Paris, using the common R32F calendar.
import {parisDay,addCivilDays,createClock} from '../clock/paris-clock-v1.mjs';
const clock=createClock();
export function fixtureAvailabilityDay(now=clock.now()){
 return addCivilDays(parisDay(now),1);
}
