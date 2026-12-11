import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import OnboardingPage from './OnboardingPage.jsx';
import {getOnboarding,updateOnboardingDismissal} from './api.js';
vi.mock('./api.js',()=>({getOnboarding:vi.fn(),updateOnboardingDismissal:vi.fn()}));
const steps=[{id:'organization',title:'Create or join an organization',description:'Set up your team',href:'/organizations/new',completed:false},{id:'project',title:'Create your first project',description:'Plan work',href:'/projects/new',completed:false},{id:'teammates',title:'Invite teammates',description:'Bring your team',href:'/team/invite',completed:false}];
const renderPage=()=>render(<MemoryRouter><OnboardingPage/></MemoryRouter>);
afterEach(()=>cleanup());
describe('OnboardingPage',()=>{
 it('shows all steps for a new user',async()=>{getOnboarding.mockResolvedValue({dismissed:false,completed:false,steps});renderPage();expect(await screen.findAllByRole('link',{name:/get started/i})).toHaveLength(3);});
 it('shows only unfinished steps for a partially onboarded user',async()=>{getOnboarding.mockResolvedValue({dismissed:false,completed:false,steps:steps.map((s,i)=>({...s,completed:i<2}))});renderPage();expect(await screen.findByText('Invite teammates')).toBeTruthy();expect(screen.queryByText('Create or join an organization')).toBeNull();expect(screen.queryByText('Create your first project')).toBeNull();expect(screen.getAllByRole('link',{name:/get started/i})).toHaveLength(1);});
 it('hides steps when completed',async()=>{getOnboarding.mockResolvedValue({dismissed:false,completed:true,steps:steps.map(s=>({...s,completed:true}))});renderPage();expect(await screen.findByText('You’re all set')).toBeTruthy();});
 it('persists dismissal and supports resume',async()=>{getOnboarding.mockResolvedValueOnce({dismissed:false,completed:false,steps}).mockResolvedValueOnce({dismissed:true,completed:false,steps}).mockResolvedValueOnce({dismissed:false,completed:false,steps});updateOnboardingDismissal.mockResolvedValue({dismissed:true});renderPage();fireEvent.click(await screen.findByRole('button',{name:/dismiss for now/i}));await waitFor(()=>expect(updateOnboardingDismissal).toHaveBeenCalledWith(true));fireEvent.click(await screen.findByRole('button',{name:/resume checklist/i}));await waitFor(()=>expect(updateOnboardingDismissal).toHaveBeenCalledWith(false));});
});
