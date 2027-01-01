import {listenFetch} from './listen.js';
// The search adapter uses the artist's own Tavily API key. No shared paid key,
// raw music, private demo URL, account log, cookie, or persistent credential.
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function researchFetch(request,env,fetcher=fetch){
  const u=new URL(request.url);
  if(u.pathname.startsWith('/api/listen/'))return listenFetch(request,fetcher);
  if(u.pathname==='/api/research/status'&&request.method==='GET')return json({available:true,provider:'tavily',mode:'user-key',creditsPerSearch:1});
  if(u.pathname!=='/api/research/search'){
    if(u.pathname.startsWith('/api/research/'))return json({error:'Not found'},404);
    return env.ASSETS.fetch(request);
  }
  if(request.method!=='POST')return json({error:'POST required'},405);
  const origin=request.headers.get('Origin');
  if(origin&&origin!==u.origin)return json({error:'Same-origin requests only'},403);
  const auth=request.headers.get('Authorization')??'';
  if(!/^Bearer tvly-[A-Za-z0-9_-]{10,250}$/.test(auth))return json({error:'Enter your own Tavily API key.'},401);
  if(Number(request.headers.get('Content-Length')??0)>4096)return json({error:'Request too large'},413);
  let body;try{const raw=await request.text();if(raw.length>4096)return json({error:'Request too large'},413);body=JSON.parse(raw);}catch{return json({error:'Invalid JSON'},400);}
  const query=typeof body?.query==='string'?body.query.trim():'';
  if(query.length<3||query.length>400)return json({error:'Search query must contain 3–400 characters.'},400);
  try{
    const upstream=await fetcher('https://api.tavily.com/search',{method:'POST',headers:{'Authorization':auth,'Content-Type':'application/json'},body:JSON.stringify({query,search_depth:'basic',max_results:10,include_answer:false,include_raw_content:false,include_images:false}),signal:AbortSignal.timeout(24000)});
    if(!upstream.ok){
      const code=upstream.status;
      return json({error:code===401||code===403?'API key rejected. Check your Tavily account.':code===429||code===432||code===402?'Tavily limit reached. Check the free credit allowance.':'Search provider unavailable ('+code+').'},code===401||code===403?401:code===429||code===432||code===402?429:502);
    }
    const result=await upstream.json();
    const rows=Array.isArray(result.results)?result.results.slice(0,10).flatMap(r=>{
      try{const u=new URL(r.url);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return [];
        return [{title:String(r.title??'').slice(0,220),url:u.href.slice(0,2048),snippet:String(r.content??'').slice(0,850)}];}catch{return [];}
    }):[];
    return json({results:rows});
  }catch{return json({error:'Search unavailable or timed out. Try again later.'},502);}
}
// Cloudflare supplies an ExecutionContext as argument three. Only tests inject a fetcher.
export default {
  fetch(request,env){return researchFetch(request,env);}
};
