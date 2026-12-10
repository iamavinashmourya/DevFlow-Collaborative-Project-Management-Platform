import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
export function createAuthService({db,getSecret=()=>process.env.JWT_SECRET,getExpiresIn=()=>process.env.JWT_EXPIRES_IN||'1d',hash=(p)=>bcrypt.hash(p,12),compare=(p,h)=>bcrypt.compare(p,h)}){
 function session(user){const secret=getSecret();if(typeof secret!=='string'||secret.length<32){const e=new Error('Authentication is not configured');e.statusCode=500;throw e;}
  return {accessToken:jwt.sign({},secret,{algorithm:'HS256',subject:user.id,expiresIn:getExpiresIn()}),user:{id:user.id,name:user.name,email:user.email}};
 }
 async function register({name,email,password}){let user;try{user=await db.user.create({data:{name,email,passwordHash:await hash(password)},select:{id:true,name:true,email:true}});}catch(e){if(e?.code==='P2002'){const conflict=new Error('An account with this email already exists');conflict.statusCode=409;conflict.code='EMAIL_ALREADY_REGISTERED';throw conflict;}throw e;}return session(user);}
 async function login({email,password}){const user=await db.user.findUnique({where:{email},select:{id:true,name:true,email:true,passwordHash:true,isActive:true}});const valid=user?await compare(password,user.passwordHash):false;if(!user||!user.isActive||!valid){const e=new Error('Invalid email or password');e.statusCode=401;e.code='INVALID_CREDENTIALS';throw e;}return session(user);}
 return {register,login};
}
