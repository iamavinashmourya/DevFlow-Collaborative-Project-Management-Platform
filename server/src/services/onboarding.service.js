const STEPS = [
 { id:'organization', title:'Create or join an organization', description:'Set up your team workspace or join one you have been invited to.', href:'/organizations/new' },
 { id:'project', title:'Create your first project', description:'Give your team a shared place to plan and track work.', href:'/projects/new' },
 { id:'teammates', title:'Invite teammates', description:'Bring the rest of your team into your workspace.', href:'/team/invite' },
];
export function createOnboardingService({db,now=()=>new Date()}) {
 async function getState(userId) {
  const [user,memberships]=await Promise.all([
   db.user.findUnique({where:{id:userId},select:{onboardingDismissedAt:true}}),
   db.membership.findMany({where:{userId},select:{organization:{select:{_count:{select:{projects:true,memberships:true}}}}}}),
  ]);
  if(!user){const e=new Error('User not found');e.statusCode=404;e.code='USER_NOT_FOUND';throw e;}
  const done={organization:memberships.length>0,project:memberships.some(x=>x.organization._count.projects>0),teammates:memberships.some(x=>x.organization._count.memberships>1)};
  const steps=STEPS.map(step=>({...step,completed:done[step.id]}));
  const dismissed=Boolean(user.onboardingDismissedAt),completed=steps.every(step=>step.completed);
  return {dismissed,completed,visible:!dismissed&&!completed,steps};
 }
 async function setDismissed(userId,dismissed){
  const user=await db.user.update({where:{id:userId},data:{onboardingDismissedAt:dismissed?now():null},select:{onboardingDismissedAt:true}});
  return {dismissed:Boolean(user.onboardingDismissedAt)};
 }
 return {getState,setDismissed};
}
