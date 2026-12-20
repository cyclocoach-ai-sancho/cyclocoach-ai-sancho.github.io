import {fixtureBody} from '../coach-route-choice/view.mjs';
import {fixtureBundle} from './legacy/banc-r19g-import-catalogue/fixtures.mjs';
export const demoBundle=now=>fixtureBundle([{...fixtureBody(now),dataset:'fixture',source:'Fictitious synthetic map'}]);
