// BYOK proxy: no shared secret, persistence, arbitrary upstream or automatic retries.
export default {async fetch(request,env){
 let url=new URL(request.url);if(url.pathname!=='/api/art/generate')return env.ASSETS.fetch(request);
 const fail=(status)=>new Response('Image generation unavailable',{status,headers:{'Cache-Control':'no-store'}});
 if(request.method!=='POST')return fail(405);
 if(request.headers.get('Origin')!==url.origin)return fail(403);
 let key=request.headers.get('Authorization')||'';if(!/^Bearer [^\\s]{16,300}$/.test(key))return fail(401);
 let input;try{let raw=await request.text();if(raw.length>12000)return fail(413);input=JSON.parse(raw)}catch{return fail(400)}
 if(!['enemy','battle'].includes(input.kind)||typeof input.prompt!=='string'||!input.prompt.trim()||input.prompt.length>6000)return fail(400);
 try{let enemy=input.kind==='enemy',up=await fetch('https://api.openai.com/v1/images/generations',{method:'POST',headers:{Authorization:key,'Content-Type':'application/json'},body:JSON.stringify({model:'gpt-image-1.5',prompt:input.prompt,n:1,size:enemy?'1024x1024':'1536x1024',quality:'medium',background:enemy?'transparent':'opaque',output_format:'png'})});if(!up.ok)return fail(up.status);let data=await up.json(),b=data.data?.[0]?.b64_json;if(typeof b!=='string'||b.length>16000000)return fail(502);let bytes=Uint8Array.from(atob(b),c=>c.charCodeAt(0));return new Response(bytes,{headers:{'Content-Type':'image/png','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}catch{return fail(502)}
}};
