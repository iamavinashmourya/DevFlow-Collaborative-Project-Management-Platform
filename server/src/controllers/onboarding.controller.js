import {prisma} from '../config/database.js';
import {createOnboardingService} from '../services/onboarding.service.js';
const service=createOnboardingService({db:prisma});
export async function getOnboarding(req,res,next){try{return res.status(200).json({success:true,data:await service.getState(req.user.id)});}catch(e){return next(e);}}
export async function updateOnboarding(req,res,next){try{return res.status(200).json({success:true,data:await service.setDismissed(req.user.id,req.validated.body.dismissed)});}catch(e){return next(e);}}
