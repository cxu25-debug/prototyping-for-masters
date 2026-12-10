export async function api(request,env){
 const u=new URL(request.url);const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
 if(request.method!=='GET')return json({error:'Method not allowed'},405);
 if(env.SERPAPI_API_KEY)return serpEvents(request,env);
 if(!env.TICKETMASTER_API_KEY)return json({error:'Live events are not configured yet.',code:'MISSING_API_KEY'},503);
 const selectedLocation=(u.searchParams.get('location')||'United States').trim().slice(0,80);
 const upstream=new URL('https://app.ticketmaster.com/discovery/v2/events.json');
 if(selectedLocation!=='United States')upstream.searchParams.set('city',selectedLocation.split(',')[0]);
 upstream.searchParams.set('apikey',env.TICKETMASTER_API_KEY);upstream.searchParams.set('countryCode','US');upstream.searchParams.set('classificationName','music');upstream.searchParams.set('size','30');upstream.searchParams.set('sort','date,asc');upstream.searchParams.set('startDateTime',new Date().toISOString().replace(/\.\d{3}Z$/,'Z'));
 const keyword=(u.searchParams.get('q')||'').trim().slice(0,100);if(keyword)upstream.searchParams.set('keyword',keyword);
 try{const response=await fetch(upstream,{signal:AbortSignal.timeout(10000)});if(!response.ok)return json({error:response.status===429?'Event service is busy. Please try again shortly.':'The event provider is unavailable. Please try again later.'},502);const result=await response.json();const events=(result._embedded?.events||[]).map(e=>{const v=e._embedded?.venues?.[0]||{};return {id:e.id,title:e.name,date:e.dates?.start?.localDate||null,time:e.dates?.start?.timeTBA?null:e.dates?.start?.localTime||null,status:e.dates?.status?.code||'unknown',venue:v.name||'Venue to be announced',city:v.city?.name||'',address:[v.address?.line1,v.city?.name,v.state?.stateCode].filter(Boolean).join(', '),image:e.images?.filter(i=>i.ratio==='16_9').sort((a,b)=>b.width-a.width)[0]?.url||null,url:e.url,genre:e.classifications?.[0]?.genre?.name||'Music'};});return json({events,source:'Ticketmaster',fetchedAt:new Date().toISOString()});}catch{return json({error:'Could not reach the event provider. Please try again.'},502);}
}

const serpMemory=new Map();const serpPending=new Map();
async function serpEvents(request,env){
 const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
 const params=new URL(request.url).searchParams;const keyword=(params.get('q')||'').trim().slice(0,100).toLowerCase();const location=(params.get('location')||'United States').trim().slice(0,80)||'United States';const queryKey=JSON.stringify([keyword,location.toLowerCase()]);const job=params.get('job')||'';if(job&&!/^[a-f0-9]{24,64}$/i.test(job))return json({error:'Invalid search reference.'},400);
 const cacheKey=new Request('https://first-note-cache.invalid/serp-events-us?v=4&q='+encodeURIComponent(keyword)+'&location='+encodeURIComponent(location));
 const memory=serpMemory.get(queryKey);if(memory&&memory.expires>Date.now())return json(memory.body);
 const cache=globalThis.caches?.default;
 if(cache){try{const hit=await cache.match(cacheKey);if(hit)return json(await hit.json());}catch{}}
 if(serpPending.has(queryKey)){try{return json(await serpPending.get(queryKey))}catch{return json({error:'The search service is busy. Please retry.',code:'PROVIDER_ERROR'},502)}}
 const work=(async()=>{
 const url=new URL(job?'https://serpapi.com/searches/'+job+'.json':'https://serpapi.com/search.json');if(!job){url.searchParams.set('engine','google_events');const city=location==='United States'?'United States':location.split(',')[0].trim();url.searchParams.set('q',(keyword?keyword+' concerts':'concerts')+' in '+city);url.searchParams.set('hl','en');url.searchParams.set('gl','us');url.searchParams.set('async','true');}url.searchParams.set('api_key',env.SERPAPI_API_KEY);
 const response=await fetch(url,{signal:AbortSignal.timeout(12000)});
 const raw=await response.json();if(raw.search_metadata?.status==='Processing'||raw.search_metadata?.status==='Queued')return {pending:true,jobId:raw.search_metadata.id,location};if(!response.ok&&!/no results|hasn.t returned|no events/i.test(raw.error||''))throw {status:response.status};if(raw.error){if(/no results|hasn.t returned|no events/i.test(raw.error))raw.events_results=[];else throw {status:502};}
 const events=await Promise.all((raw.events_results||[]).map(async e=>{
 const address=Array.isArray(e.address)?e.address:[];const venue=e.venue?.name||address[0]||'Venue to be announced';const date=e.date?.start_date||'Date TBA';const direct=(e.link||e.ticket_info?.find(x=>x.link_type==='tickets')?.link||'');const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode([e.title,venue,date].join('|')));const id='serp-'+Array.from(new Uint8Array(hash)).slice(0,12).map(x=>x.toString(16).padStart(2,'0')).join('');
 return {id,title:e.title||'Live music',date,time:null,when:e.date?.when||date,status:'See listing',venue,city:address.slice(1).join(', '),address:address.join(', '),image:/^https:\/\//.test(e.thumbnail||e.image||'')?(e.thumbnail||e.image):null,url:/^https:\/\//.test(direct)?direct:null,genre:e.type||'Live music',source:'SerpApi · Google Events'};
 }));const body={events,location,source:'SerpApi · Google Events',fetchedAt:new Date().toISOString()};
 if(serpMemory.size>80)serpMemory.clear();serpMemory.set(queryKey,{body,expires:Date.now()+21600000});
 if(cache){try{await cache.put(cacheKey,new Response(JSON.stringify(body),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=21600'}}));}catch{}}
 return body;
 })();serpPending.set(queryKey,work);
 try{return json(await work)}catch(error){return json({error:error.status===429?'Search quota reached. Please try again later.':error.status===401?'The event API key needs to be checked.':'Unable to load live events. Please try again.',code:'PROVIDER_ERROR'},502)}finally{serpPending.delete(queryKey)}
}

export async function eventImage(request){try{const url=new URL(new URL(request.url).searchParams.get('url')||'');const allowed=['gstatic.com','googleusercontent.com','ticketm.net','ticketmaster.com'];if(url.protocol!=='https:'||url.port||url.username||url.password||!allowed.some(host=>url.hostname===host||url.hostname.endsWith('.'+host)))return new Response('Unsupported image source',{status:400});const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(10000)});const type=response.headers.get('content-type')||'';if(!response.ok||!/^image\/(jpeg|png|webp|avif|gif)/i.test(type))return new Response('Image unavailable',{status:502});if(Number(response.headers.get('content-length'))>5000000)return new Response('Image too large',{status:413});const bytes=await response.arrayBuffer();if(bytes.byteLength>5000000)return new Response('Image too large',{status:413});return new Response(bytes,{headers:{'Content-Type':type,'Cache-Control':'private, max-age=86400'}})}catch{return new Response('Image unavailable',{status:502})}}
