import {useState,useEffect,useRef} from 'react';
import {api} from './api';
import {Md,size} from './Md';
function Editor({p,cats,done}){
 const [f,setF]=useState(p),[pv,setPv]=useState(false),[err,setErr]=useState(''),ta=useRef();
 const set=k=>e=>setF({...f,[k]:e.target.value});
 const ins=(a,b='')=>{const t=ta.current,s=t.selectionStart,e=t.selectionEnd;setF(x=>({...x,content:x.content.slice(0,s)+a+x.content.slice(s,e)+b+x.content.slice(e)}))};
 const up=async(file,kind)=>{if(!file)return;const fd=new FormData();fd.append('file',file);try{const r=await api('/admin/upload',{method:'POST',body:fd});
  if(kind==='cover')setF(x=>({...x,image:r.stored}));else if(kind==='inline')ins(`![${r.name.replace(/[\[\]]/g,'')}](/uploads/${r.stored})`);else setF(x=>({...x,files:[...x.files,r]}))}catch(e){setErr(e.message)}};
 const save=async status=>{try{const b={...f,status};f.id?await api('/admin/posts/'+f.id,{method:'PUT',body:b}):await api('/admin/posts',{method:'POST',body:b});done()}catch(e){setErr(e.message)}};
 const rm=async s=>{await api('/admin/upload/'+s,{method:'DELETE'});setF(x=>({...x,files:x.files.filter(y=>y.stored!==s)}))};
 return <div className="term"><h2>{f.id?'Modifier':'Nouvelle publication'}</h2>
  <input placeholder="Titre" value={f.title} onChange={set('title')}/><input placeholder="Description courte" value={f.description} onChange={set('description')}/>
  <select value={f.cat||''} onChange={set('cat')}>{cats.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
  <label className="btn">Image de couverture<input hidden type="file" accept="image/*" onChange={e=>up(e.target.files[0],'cover')}/></label>{f.image&&<span> <img className="thumb" src={'/uploads/'+f.image} alt=""/> <button className="ghost" onClick={()=>setF({...f,image:''})}>retirer</button></span>}
  <div className="tools"><button onClick={()=>ins('**','**')}>Gras</button><button onClick={()=>ins('# ')}>Titre</button><button onClick={()=>ins('## ')}>Sous-titre</button><button onClick={()=>ins('[texte](https://','')}>Lien</button>
   <label className="btn">Image<input hidden type="file" accept="image/*" onChange={e=>up(e.target.files[0],'inline')}/></label><button onClick={()=>setPv(!pv)}>{pv?'Éditer':'Prévisualiser'}</button></div>
  {pv?<div className="post pv"><h1>{f.title}</h1><Md t={f.content}/></div>:<textarea ref={ta} rows="14" placeholder="Contenu détaillé…" value={f.content} onChange={set('content')}/>}
  <h4>Fichiers joints (png, jpg, pdf, zip — 4 Mo max)</h4>{f.files.map(x=><div key={x.stored} className="row">{x.name} <span className="dim">{size(x.size)}</span><button className="ghost" onClick={()=>rm(x.stored)}>supprimer</button></div>)}
  <label className="btn">+ Ajouter un fichier<input hidden type="file" accept=".pdf,.zip,image/*" onChange={e=>up(e.target.files[0],'file')}/></label>
  <p className="dim">Politique : analyses et ressources pédagogiques uniquement. Aucune donnée personnelle volée ni identifiant compromis.</p>
  <div className="row"><button onClick={()=>save('published')}>Publier</button><button className="ghost" onClick={()=>save('draft')}>Brouillon</button><button className="ghost" onClick={done}>Annuler</button></div>{err&&<p className="err">{err}</p>}</div>}
export default function Admin({site,setSite}){
 const [tab,setTab]=useState('posts'),[list,setList]=useState([]),[ed,setEd]=useState(null),[stats,setStats]=useState(null),[cn,setCn]=useState(''),[pw,setPw]=useState({old:'',new:''}),[msg,setMsg]=useState(''),[s,setS]=useState(site.settings);
 const load=()=>{api('/admin/posts').then(setList);api('/admin/stats').then(setStats)};useEffect(load,[]);
 const edit=async id=>setEd(id?await api('/admin/posts/'+id):{title:'',description:'',image:'',content:'',cat:site.categories[0]?.id,files:[]});
 const del=async id=>{if(confirm('Supprimer cette publication ?')){await api('/admin/posts/'+id,{method:'DELETE'});load()}};
 const flash=async fn=>{try{await fn();setMsg('Enregistré')}catch(e){setMsg(e.message)}};
 if(ed)return <Editor p={ed} cats={site.categories} done={()=>{setEd(null);load()}}/>;
 return <div><nav className="cats">{[['posts','Publications'],['stats','Statistiques'],['site','Site & catégories']].map(([k,l])=><button key={k} className={tab===k?'on':''} onClick={()=>{setTab(k);setMsg('');load()}}>{l}</button>)}</nav>
  {tab==='posts'&&<><button onClick={()=>edit()}>+ Nouvelle publication</button>{list.map(p=><div key={p.id} className="row"><b>{p.title}</b><span className="dim">{p.category||'—'} · {p.status==='published'?'publié':'brouillon'} · {p.views} vues · ▲{p.up} ▼{p.down}</span><button className="ghost" onClick={()=>edit(p.id)}>modifier</button><button className="ghost bad" onClick={()=>del(p.id)}>supprimer</button></div>)}{!list.length&&<p className="dim">Aucune publication. Crée la première.</p>}</>}
  {tab==='stats'&&stats&&<div className="term"><p>{stats.posts} publications ({stats.published} publiées, {stats.drafts} brouillons) · {stats.users} comptes · {stats.views} consultations</p><h4>Plus consultées</h4>{stats.top.map(t=><div key={t.id} className="row">{t.title}<span className="dim">{t.views}</span></div>)}<h4>Journal des actions</h4>{stats.logs.map((l,i)=><div key={i} className="dim">{l.at} {l.who} — {l.action}</div>)}</div>}
  {tab==='site'&&<div className="term"><h4>Site</h4><input value={s.title} onChange={e=>setS({...s,title:e.target.value})}/><input value={s.description} onChange={e=>setS({...s,description:e.target.value})}/><button onClick={()=>flash(async()=>setSite(await api('/admin/site',{method:'PUT',body:s})))}>Enregistrer</button>
   <h4>Catégories</h4>{site.categories.map(c=><div key={c.id} className="row">{c.name}<button className="ghost bad" onClick={async()=>setSite(await api('/admin/categories/'+c.id,{method:'DELETE'}))}>supprimer</button></div>)}
   <div className="row"><input placeholder="Nouvelle catégorie" value={cn} onChange={e=>setCn(e.target.value)}/><button onClick={async()=>{setSite(await api('/admin/categories',{method:'POST',body:{name:cn}}));setCn('')}}>Ajouter</button></div>
   <h4>Mot de passe admin</h4><input type="password" placeholder="Ancien" value={pw.old} onChange={e=>setPw({...pw,old:e.target.value})}/><input type="password" placeholder="Nouveau (10+ caractères)" value={pw.new} onChange={e=>setPw({...pw,new:e.target.value})}/><button onClick={()=>flash(()=>api('/password',{method:'POST',body:pw}))}>Changer</button>{msg&&<p className="dim">{msg}</p>}</div>}</div>}
