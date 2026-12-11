import assert from 'node:assert/strict';
import {describe,it} from 'node:test';
import {createOnboardingService} from '../src/services/onboarding.service.js';
function fakeDb({dismissedAt=null,organizations=[]}={}){let saved=dismissedAt;return{
 user:{findUnique:async()=>({onboardingDismissedAt:saved}),update:async({data})=>{saved=data.onboardingDismissedAt;return{onboardingDismissedAt:saved};}},
 membership:{findMany:async()=>organizations.map(organization=>({organization}))},
};}
describe('onboarding service',()=>{
 it('marks all steps incomplete for a user with no workspace',async()=>{const s=createOnboardingService({db:fakeDb()});const state=await s.getState('u1');assert.equal(state.visible,true);assert.deepEqual(state.steps.map(x=>x.completed),[false,false,false]);});
 it('derives partial progress from real memberships and workspace counts',async()=>{const s=createOnboardingService({db:fakeDb({organizations:[{_count:{projects:1,memberships:1}}]})});const state=await s.getState('u1');assert.deepEqual(state.steps.map(x=>x.completed),[true,true,false]);});
 it('marks the checklist complete only when all three conditions are true',async()=>{const s=createOnboardingService({db:fakeDb({organizations:[{_count:{projects:2,memberships:3}}]})});const state=await s.getState('u1');assert.equal(state.completed,true);assert.equal(state.visible,false);});
 it('persists dismiss and resume using the user record',async()=>{const s=createOnboardingService({db:fakeDb(),now:()=>new Date('2026-12-10T00:00:00Z')});assert.deepEqual(await s.setDismissed('u1',true),{dismissed:true});assert.deepEqual(await s.setDismissed('u1',false),{dismissed:false});});
});
