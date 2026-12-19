// Rendu sûr : aucun HTML brut, liens http(s) et images /uploads uniquement
export function Md({t}){
 const inl=s=>s.split(/(!\[[^\]]*\]\([^)]+\)|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).map((p,i)=>{let m;
  if(m=p.match(/^!\[([^\]]*)\]\((\/uploads\/[\w.]+)\)$/))return <img key={i} src={m[2]} alt={m[1]}/>;
  if(m=p.match(/^\*\*(.+)\*\*$/))return <b key={i}>{m[1]}</b>;
  if(m=p.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/))return <a key={i} href={m[2]} target="_blank" rel="noopener noreferrer nofollow">{m[1]}</a>;
  return p});
 return t.split('\n').map((l,i)=>l.startsWith('## ')?<h4 key={i}>{inl(l.slice(3))}</h4>:l.startsWith('# ')?<h3 key={i}>{inl(l.slice(2))}</h3>:l.trim()?<p key={i}>{inl(l)}</p>:null)}
export const size=n=>n>1e6?(n/1e6).toFixed(1)+' Mo':Math.ceil(n/1e3)+' Ko';
