import { createClient } from "npm:@supabase/supabase-js@2";
const headers = {
  "Access-Control-Allow-Origin": "https://htr2b.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
const reply = (status:number) => new Response(null,{status,headers});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return reply(204);
 if(req.method!=="POST")return reply(405);
 try {
  const {username,password}=await req.json();
  if(typeof username!=="string"||!/^[a-z0-9_]{3,32}$/.test(username)||
    typeof password!=="string"||password.length<10||new TextEncoder().encode(password).length>72)return reply(400);
  const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const ip=req.headers.get("cf-connecting-ip")||req.headers.get("x-forwarded-for")?.split(",")[0]||"default";
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ip+"|"+new Date().toISOString().slice(0,10)));
  const {data,error}=await admin.rpc("allow_signup",{fingerprint_key:Array.from(new Uint8Array(digest)).join("-")});
  if(error)return reply(503);
  if(!data)return reply(429);
  const result=await admin.auth.admin.createUser({email:username+"@fitness.invalid",password,email_confirm:true});
  if(result.error)return reply(result.error.status===422?409:400);
  return reply(201);
 }catch{return reply(400)}
});
