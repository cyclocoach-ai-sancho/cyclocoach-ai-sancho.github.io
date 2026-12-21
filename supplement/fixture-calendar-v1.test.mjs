import test from 'node:test';import assert from 'node:assert/strict';import {fixtureAvailabilityDay} from './fixture-calendar-v1.mjs';
test('fixture stays relative to Paris date across Sunday/Monday, year and summer-time boundaries',()=>{
 for(const [t,expected] of [['2026-12-20T22:59:59Z','2026-12-21'],['2026-12-20T23:00:00Z','2026-12-22'],['2026-12-31T23:00:00Z','2027-01-02'],['2026-03-29T21:59:59Z','2026-03-30'],['2026-03-29T22:00:00Z','2026-03-31']])assert.equal(fixtureAvailabilityDay(Date.parse(t)),expected);
});
