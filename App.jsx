import {useState,useEffect,useCallback} from 'react';
import {api,setCsrf} from './api';
import {Md,size} from './Md';
import Admin from './Admin';
const SEC=[['Derniers leaks',['Data Leaks']],['Dernières découvertes',['Vulnerabilities','Exploits & Research','OSINT']],['Outils & Ressources',['Tools','Tutorials','Databases']],['Actualités cybersécurité',['News','Cybersecurity']]];
const day=d=>new Date(d.replace(' ','T')+'Z').toLocaleDateString('fr-FR');

function Gate({onOk}){
 const [c,setC]=useState(null),[a,setA]=useState(''),[hp,setHp]=useState(''),[st,setSt]=useState('idle'),[err,setErr]=useState('');
 const load=()=>api('/captcha').then(setC);useEffect(()=>{load()},[]);
 const go=async e=>{e.preventDefault();setSt('scan');setErr('');await new Promise(r=>setTimeout(r,1400));
  try{await api('/captcha',{method:'POST',body:{id:c.id,answer:a,hp}});setSt('ok');setTimeout(onOk,600)}catch(x){setErr(x.message);setSt('idle');setA('');load()}};
 return <main className="gate"><form onSubmit={go} className="term">
  <h1 className="logo">QSEKGET<span>LEAK</span></h1>
  <p className="dim">$ vérification anti-robot requise</p>
  <label className="q">Résous : <b>{c?.q||'…'}</b> = <input value={a} onChange={e=>setA(e.target.value)} inputMode="numeric" autoFocus required maxLength="5"/></label>
  <input className="hp" tabIndex="-1" autoComplete="off" value={hp} onChange={e=>setHp(e.target.value)} aria-hidden="true"/>
  <button disabled={!c||st!=='idle'}>{st==='scan'?'analyse en cours…':st==='ok'?'accès autorisé':'Je ne suis pas un robot'}</button>
  <div className={'bar '+st}><i/></div>{err&&<p className="err">{err}</p>}
 </form></main>}

function Auth({onDone,admin}){
 const [reg,setReg]=useState(false),[f,setF]=useState({email:'',name:'',password:''}),[err,setErr]=useState('');
 const s=k=>e=>setF({...f,[k]:e.target.value});
 const go=async e=>{e.preventDefault();try{const r=await api(reg?'/register':'/login',{method:'POST',body:f});setCsrf(r.csrf);onDone(r.user)}catch(x){setErr(x.message)}};
 return <form className="term narrow" onSubmit={go}><h2>{admin?'Connexion administrateur':reg?'Créer un compte':'Connexion'}</h2>
  <input placeholder="Email" type="email" value={f.email} onChange={s('email')} required/>
  {reg&&<input placeholder="Pseudo" value={f.name} onChange={s('name')} required/>}
  <input placeholder="Mot de passe" type="password" value={f.password} onChange={s('password')} required/>
  <button>{reg?'Créer mon compte':'Se connecter'}</button>{err&&<p className="err">{err}</p>}
  {!admin&&<p className="dim link" onClick={()=>setReg(!reg)}>{reg?'J’ai déjà un compte':'Pas de compte ? Inscris-toi'}</p>}</form>}

function Votes({p,user,go}){
 const vote=async v=>{if(!user)return go();await api(`/posts/${p.id}/vote`,{method:'POST',body:{v:p.mine===v?0:v}});window.dispatchEvent(new Event('qk-refresh'))};
 return <span className="votes"><button className={p.mine===1?'on':''} onClick={e=>{e.stopPropagation();vote(1)}} aria-label="Like">▲ {p.up}</button><button className={p.mine===-1?'on bad':''} onClick={e=>{e.stopPropagation();vote(-1)}} aria-label="Dislike">▼ {p.down}</button></span>}

function Card({p,open,user,go}){return <article className="card" onClick={()=>open(p.id)}>
 {p.image&&<img src={'/uploads/'+p.image} alt=""/>}<div><small className="tag">{p.category||'—'}</small><h3>{p.title}</h3><p>{p.description}</p>
 <footer><span className="dim">{day(p.created)} · {p.views} vues{p.files.length?` · ${p.files.length} fichier(s)`:''}</span><Votes p={p} user={user} go={go}/></footer></div></article>}

function Post({id,back,user,go,tick}){
 const [p,setP]=useState(null);useEffect(()=>{api('/posts/'+id).then(setP).catch(back)},[id,tick]);
 if(!p)return <p className="dim">chargement…</p>;
 return <article className="post"><button className="ghost" onClick={back}>← retour</button><small className="tag">{p.category}</small><h1>{p.title}</h1>
  <p className="dim">{day(p.created)} · {p.views} vues</p>{p.image&&<img className="cover" src={'/uploads/'+p.image} alt=""/>}<p className="lead">{p.description}</p><Md t={p.content}/>
  {p.files.length>0&&<div className="files"><h4>Fichiers</h4>{p.files.map(f=><a key={f.stored} href={'/uploads/'+f.stored} download={f.name}>⬇ {f.name} <span className="dim">({size(f.size)})</span></a>)}</div>}
  <Votes p={p} user={user} go={go}/></article>}

function Home({site,user,go,tick,open}){
 const [posts,setP]=useState([]),[q,setQ]=useState(''),[cat,setCat]=useState(0);
 useEffect(()=>{const t=setTimeout(()=>api('/posts?q='+encodeURIComponent(q)).then(setP),200);return()=>clearTimeout(t)},[q,tick]);
 const shown=posts.filter(p=>!cat||p.cat===cat),cn=n=>site.categories.find(c=>c.id===cat)?.name===n;
 return <>
  <section className="hero"><h1 className="logo big">QSEKGET<span>LEAK</span></h1><p>{site.settings.description}</p>
   <input className="search" placeholder="$ rechercher une publication…" value={q} onChange={e=>setQ(e.target.value)}/>
   <nav className="cats"><button className={!cat?'on':''} onClick={()=>setCat(0)}>Tout</button>{site.categories.map(c=><button key={c.id} className={cat===c.id?'on':''} onClick={()=>setCat(c.id)}>{c.name}</button>)}</nav></section>
  {!posts.length&&<p className="dim empty">Aucune publication pour le moment.</p>}
  {(q||cat)?<div className="grid">{shown.map(p=><Card key={p.id} p={p} open={open} user={user} go={go}/>)}</div>
   :SEC.map(([t,names])=>{const l=posts.filter(p=>names.includes(p.category)).slice(0,6);return l.length>0&&<section key={t}><h2 className="sec">{t}</h2><div className="grid">{l.map(p=><Card key={p.id} p={p} open={open} user={user} go={go}/>)}</div></section>})}</>}

export default function App(){
 const [st,setSt]=useState('load'),[user,setUser]=useState(null),[site,setSite]=useState(null),[view,setView]=useState('home'),[tick,setTick]=useState(0);
 const isAdmin=location.pathname.startsWith('/admin');
 const boot=useCallback(async()=>{const m=await api('/me');setCsrf(m.csrf);setUser(m.user);if(!m.human)return setSt('gate');setSite(await api('/site'));setSt('ok')},[]);
 useEffect(()=>{boot()},[boot]);
 useEffect(()=>{if(st!=='ok')return;let rev;const ref=async()=>{setTick(x=>x+1);setSite(await api('/site'))},t=setInterval(async()=>{try{const {rev:n}=await api('/rev');if(rev!==undefined&&n!==rev)ref();rev=n}catch{}},5000);window.addEventListener('qk-refresh',ref);return()=>{clearInterval(t);window.removeEventListener('qk-refresh',ref)}},[st]);
 useEffect(()=>{if(site)document.title=site.settings.title},[site]);
 if(st==='load')return <p className="dim empty">…</p>;
 if(st==='gate')return <Gate onOk={boot}/>;
 const logout=async()=>{await api('/logout',{method:'POST'});setUser(null);if(isAdmin)location.href='/'};
 return <><header><a href="/" className="logo sm">QSEKGET<span>LEAK</span></a><div>
  {user?<><span className="dim">{user.name}</span>{user.role==='admin'&&!isAdmin&&<a href="/admin" className="btn">admin</a>}<button onClick={logout}>Déconnexion</button></>:<button onClick={()=>setView('auth')}>Connexion</button>}</div></header>
  <main>{isAdmin?(user?.role==='admin'?<Admin site={site} setSite={setSite}/>:<Auth admin onDone={setUser}/>)
   :view==='auth'&&!user?<Auth onDone={u=>{setUser(u);setView('home')}}/>
   :typeof view==='number'?<Post id={view} back={()=>setView('home')} user={user} go={()=>setView('auth')} tick={tick}/>
   :<Home site={site} user={user} go={()=>setView('auth')} tick={tick} open={setView}/>}</main>
  <footer className="foot">Contenu éducatif et défensif uniquement. Aucune donnée personnelle volée, aucun identifiant compromis.</footer></>}
