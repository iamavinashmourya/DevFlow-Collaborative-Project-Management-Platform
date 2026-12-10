import {prisma} from '../config/database.js';
import {createAuthService} from '../services/auth.service.js';
const service=createAuthService({db:prisma});
async function respond(fn,status,req,res,next){try{return res.status(status).json({success:true,data:await fn(req.validated.body)});}catch(e){return next(e);}}
export const register=(req,res,next)=>respond(body=>service.register(body),201,req,res,next);
export const login=(req,res,next)=>respond(body=>service.login(body),200,req,res,next);
