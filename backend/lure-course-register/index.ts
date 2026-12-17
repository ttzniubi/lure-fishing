import {createClient} from "npm:@supabase/supabase-js@2";
const H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type,apikey","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json"};
const result=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:H});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:H});if(req.method!=="POST")return result({error:"method"},405);
 if(req.headers.get("apikey")!=="sb_publishable_7ZyFvkPkBw6ILvN4Xverow_oGoPUIKI")return result({error:"key"},401);
 try{
 const data=await req.text();if(data.length>2048)return result({error:"size"},413);const {email,password}=JSON.parse(data);
 if(typeof email!=="string"||!/^\S+@\S+\.\S+$/.test(email)||email.length>254||typeof password!=="string"||password.length<8||password.length>128)return result({error:"format"},400);
 const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 const ip=(req.headers.get("x-forwarded-for")||"unknown").split(",")[0].trim();
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ip+":"+Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")));
 const hash=Array.from(new Uint8Array(bytes)).map(x=>x.toString(16).padStart(2,"0")).join("");
 const quota=await admin.rpc("lure_registration_quota",{k:hash});if(quota.error||!quota.data)return result({error:"rate_limit"},429);
 const created=await admin.auth.admin.createUser({email:email.trim(),password,email_confirm:true,user_metadata:{app:"LURE FISHING course",email_ownership_verified:false}});
 if(created.error)return result({error:"registration_failed"},400);
 const login=await admin.auth.signInWithPassword({email:email.trim(),password});if(login.error||!login.data.session)return result({error:"retry_login"},400);
 return result(login.data.session);
 }catch{return result({error:"unavailable"},503)}
});
