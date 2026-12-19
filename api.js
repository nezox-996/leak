let csrf='';export const setCsrf=t=>{csrf=t};
export async function api(url,o={}){const h={'x-csrf':csrf};let body=o.body;if(body&&!(body instanceof FormData)){h['content-type']='application/json';body=JSON.stringify(body)}
const r=await fetch('/api'+url,{method:o.method||'GET',headers:h,body,credentials:'same-origin'}),d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(d.error||'Erreur'),{gate:d.gate});return d}
