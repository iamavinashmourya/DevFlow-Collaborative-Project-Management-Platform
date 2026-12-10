import {prisma} from '../config/database.js';
import {createInvitationService} from '../services/invitation.service.js';
const service=createInvitationService({db:prisma});
export async function acceptInvitation(req,res,next){try{return res.status(200).json({success:true,data:await service.acceptForUser(req.user.id,req.user.email,req.validated.body.token)});}catch(e){return next(e);}}
