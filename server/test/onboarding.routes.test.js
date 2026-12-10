import assert from 'node:assert/strict';
import {after,before,test} from 'node:test';
import app from '../src/app.js';
let server,baseUrl;
before(async()=>{server=app.listen(0,'127.0.0.1');await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject);});baseUrl=`http://127.0.0.1:${server.address().port}`;});
after(async()=>{if(server)await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));});
test('onboarding endpoints require an authenticated account',async()=>{
 const get=await fetch(`${baseUrl}/api/v1/onboarding`);
 assert.equal(get.status,401);assert.equal((await get.json()).code,'UNAUTHENTICATED');
 const patch=await fetch(`${baseUrl}/api/v1/onboarding`,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({dismissed:true})});
 assert.equal(patch.status,401);assert.equal((await patch.json()).code,'UNAUTHENTICATED');
});
