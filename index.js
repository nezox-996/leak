const express=require('express'),helmet=require('helmet'),cookie=require('cookie-session'),multer=require('multer'),bcrypt=require('bcryptjs'),path=require('path'),crypto=require('crypto');
const {run,ready,NOW}=require('../lib/db');
const PROD=process.env.NODE_ENV==='production'||!!process.env.VERCEL,S=(x,n)=>String(x??'').trim().slice(0,n);
if(PROD&&!process.env.SESSION_SECRET)throw new Error('SESSION_SECRET manquant');
const SECRET=process.env.SESSION_SECRET||'dev-only-secret',hm=s=>crypto.createHmac('sha256',SECRET).update(s).digest('hex');
const app=express();app.set('trust proxy',1);
// wrapper async pour Express 4
const W=f=>(q,r,n)=>Promise.resolve(f(q,r,n)).catch(e=>{console.error(e);r.status(500).json({error:'Erreur serveur'})});
for(const m of['get','post','put','delete']){const o=app[m].bind(app);app[m]=(p,...h)=>h.length?o(p,...h.flat().map(W)):o(p)}
app.use(helmet({contentSecurityPolicy:{useDefaults:true,directives:{'upgrade-insecure-requests':PROD?[]:null}},crossOriginResourcePolicy:{policy:'same-origin'}}));
app.use((q,r,n)=>ready.then(n,()=>r.status(500).json({error:'Base de données indisponible'})));
app.use(express.json({limit:'200kb'}));
app.use(cookie({name:'qk',keys:[SECRET],httpOnly:true,sameSite:'strict',secure:PROD,maxAge:864e5}));
app.use('/api',(q,r,n)=>{q.session.csrf??=crypto.randomBytes(16).toString('hex');if(q.method!=='GET'&&q.get('x-csrf')!==q.session.csrf)return r.status(403).json({error:'CSRF'});n()});
const human=(q,r,n)=>q.session.human?n():r.status(401).json({error:'Vérification requise',gate:true});
const user=(q,r,n)=>q.session.user?n():r.status(401).json({error:'Connexion requise'});
const admin=(q,r,n)=>q.session.user?.role==='admin'?n():r.status(403).json({error:'Interdit'});
const A=[human,user,admin];
const log=(q,a)=>run('insert into logs(who,action) values($1,$2)',[q.session.user?.email||'-',a]);
const push=()=>run(`update settings set v=((v::int)+1)::text where k='rev'`);
// Limitation de tentatives partagée entre instances (table hits)
const lim=(n,max,ms)=>async(q,r,x)=>{const k=n+':'+q.ip,t=Date.now();if(Math.random()<.02)await run('delete from hits where ts<$1',[t-36e5]);const c=(await run('select count(*)::int c from hits where k=$1 and ts>$2',[k,t-ms]))[0].c;if(c>=max)return r.status(429).json({error:'Trop de tentatives, réessaie plus tard'});await run('insert into hits values($1,$2)',[k,t]);x()};
// CAPTCHA sans état : jeton signé lié à la session, délai min 1 s, expire à 5 min
app.get('/api/captcha',lim('cg',30,6e4),(q,r)=>{const a=1+crypto.randomInt(20),b=1+crypto.randomInt(9),op=['+','-','×'][crypto.randomInt(3)],ans=op==='+'?a+b:op==='-'?a-b:a*b,t=Date.now();r.json({id:t+'.'+hm(q.session.csrf+t+ans),q:`${a} ${op} ${b}`})});
app.post('/api/captcha',lim('cp',15,6e4),(q,r)=>{const[t,sig]=S(q.body.id,80).split('.'),age=Date.now()-+t;if(q.body.hp||!sig||age<1000||age>3e5||hm(q.session.csrf+t+S(q.body.answer,5))!==sig)return r.status(400).json({error:'Vérification échouée, réessaie'});q.session.human=true;r.json({ok:true})});
app.get('/api/me',(q,r)=>r.json({user:q.session.user||null,human:!!q.session.human,csrf:q.session.csrf}));
const start=(q,r,u)=>{q.session={human:q.session.human,csrf:crypto.randomBytes(16).toString('hex'),user:{id:u.id,email:u.email,name:u.name,role:u.role}};r.json({user:q.session.user,csrf:q.session.csrf})};
const DUMMY=bcrypt.hashSync('x',10);
app.post('/api/login',human,lim('l',10,9e5),async(q,r)=>{const u=(await run('select * from users where email=$1',[S(q.body.email,120).toLowerCase()]))[0];if(!bcrypt.compareSync(String(q.body.password||'').slice(0,100),u?u.hash:DUMMY)||!u)return r.status(401).json({error:'Identifiants invalides'});if(u.role==='admin')await run('insert into logs(who,action) values($1,$2)',[u.email,'login']);start(q,r,u)});
app.post('/api/register',human,lim('r',10,36e5),async(q,r)=>{const e=S(q.body.email,120).toLowerCase(),n=S(q.body.name,30),p=String(q.body.password||'').slice(0,100);if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)||n.length<2||p.length<8)return r.status(400).json({error:'Email valide, pseudo (2+) et mot de passe (8+) requis'});
 try{const id=(await run('insert into users(email,name,hash) values($1,$2,$3) returning id',[e,n,bcrypt.hashSync(p,10)]))[0].id;start(q,r,{id,email:e,name:n,role:'user'})}catch{r.status(409).json({error:'Email déjà utilisé'})}});
app.post('/api/logout',(q,r)=>{q.session.user=null;r.json({ok:true})});
app.post('/api/password',user,async(q,r)=>{const u=(await run('select * from users where id=$1',[q.session.user.id]))[0],n=String(q.body.new||'').slice(0,100);if(!bcrypt.compareSync(String(q.body.old||'').slice(0,100),u.hash)||n.length<10)return r.status(400).json({error:'Ancien mot de passe incorrect ou nouveau trop court (10+)'});await run('update users set hash=$1 where id=$2',[bcrypt.hashSync(n,10),u.id]);await log(q,'password change');r.json({ok:true})});
const site=async()=>({settings:Object.fromEntries((await run(`select * from settings where k<>'rev'`)).map(x=>[x.k,x.v])),categories:await run('select * from categories order by id')});
app.get('/api/site',human,async(q,r)=>r.json(await site()));
app.get('/api/rev',human,async(q,r)=>r.json({rev:(await run(`select v from settings where k='rev'`))[0].v}));
const SEL=`select p.id,p.title,p.description,p.image,p.cat,c.name category,p.status,p.created,p.updated,p.views,p.files,(select count(*)::int from votes where pid=p.id and v=1) up,(select count(*)::int from votes where pid=p.id and v=-1) down,(select v from votes where pid=p.id and uid=$1) mine from posts p left join categories c on c.id=p.cat`;
const fm=x=>({...x,files:JSON.parse(x.files)});
app.get('/api/posts',human,async(q,r)=>{const s='%'+S(q.query.q,60).replace(/[%_]/g,'')+'%';r.json((await run(SEL+` where p.status='published' and (p.title ilike $2 or p.description ilike $2) order by p.created desc limit 200`,[q.session.user?.id||0,s])).map(fm))});
app.get('/api/posts/:id',human,async(q,r)=>{const id=+q.params.id||0,p=(await run(SEL+` where p.id=$2 and p.status='published'`,[q.session.user?.id||0,id]))[0];if(!p)return r.status(404).json({error:'Introuvable'});await run('update posts set views=views+1 where id=$1',[id]);r.json({...fm(p),content:(await run('select content from posts where id=$1',[id]))[0].content})});
app.post('/api/posts/:id/vote',human,user,async(q,r)=>{const v=[1,-1].includes(+q.body.v)?+q.body.v:0,id=+q.params.id||0;if(!(await run(`select 1 from posts where id=$1 and status='published'`,[id])).length)return r.status(404).json({error:'Introuvable'});
 await(v?run('insert into votes values($1,$2,$3) on conflict(uid,pid) do update set v=excluded.v',[q.session.user.id,id,v]):run('delete from votes where uid=$1 and pid=$2',[q.session.user.id,id]));await push();r.json({ok:true})});
// Admin
async function pdata(b){const t=S(b.title,200);if(!t)throw new Error('Titre requis');const req=(Array.isArray(b.files)?b.files:[]).slice(0,20).filter(f=>/^[a-f0-9]{32}\.[a-z]{3,4}$/.test(f?.stored)),rows=req.length?await run('select name,size from files where name=any($1)',[req.map(f=>f.stored)]):[],files=req.filter(f=>rows.some(x=>x.name===f.stored)).map(f=>({stored:f.stored,name:S(f.name,120),size:rows.find(x=>x.name===f.stored).size})),img=S(b.image,60);
 return[t,S(b.description,500),/^[a-f0-9]{32}\.(png|jpe?g|gif|webp)$/.test(img)?img:'',S(b.content,50000),+b.cat||null,b.status==='published'?'published':'draft',JSON.stringify(files)]}
app.get('/api/admin/posts',A,async(q,r)=>r.json((await run(SEL+' order by p.updated desc',[0])).map(fm)));
app.get('/api/admin/posts/:id',A,async(q,r)=>{const p=(await run('select * from posts where id=$1',[+q.params.id||0]))[0];p?r.json({...p,files:JSON.parse(p.files)}):r.status(404).json({error:'Introuvable'})});
app.post('/api/admin/posts',A,async(q,r)=>{try{const id=(await run('insert into posts(title,description,image,content,cat,status,files) values($1,$2,$3,$4,$5,$6,$7) returning id',await pdata(q.body)))[0].id;await log(q,'create post '+id);await push();r.json({id})}catch(e){r.status(400).json({error:e.message})}});
app.put('/api/admin/posts/:id',A,async(q,r)=>{try{await run(`update posts set title=$1,description=$2,image=$3,content=$4,cat=$5,status=$6,files=$7,updated=${NOW} where id=$8`,[...await pdata(q.body),+q.params.id||0]);await log(q,'update post '+q.params.id);await push();r.json({ok:true})}catch(e){r.status(400).json({error:e.message})}});
app.delete('/api/admin/posts/:id',A,async(q,r)=>{const id=+q.params.id||0;await run('delete from posts where id=$1',[id]);await run('delete from votes where pid=$1',[id]);await log(q,'delete post '+id);await push();r.json({ok:true})});
app.put('/api/admin/site',A,async(q,r)=>{for(const k of['title','description'])await run('insert into settings values($1,$2) on conflict(k) do update set v=excluded.v',[k,S(q.body[k],300)]);await log(q,'site update');await push();r.json(await site())});
app.post('/api/admin/categories',A,async(q,r)=>{const n=S(q.body.name,40);if(n){await run('insert into categories(name) values($1) on conflict do nothing',[n]);await log(q,'add category '+n)}await push();r.json(await site())});
app.delete('/api/admin/categories/:id',A,async(q,r)=>{const id=+q.params.id||0;await run('update posts set cat=null where cat=$1',[id]);await run('delete from categories where id=$1',[id]);await log(q,'delete category '+id);await push();r.json(await site())});
app.get('/api/admin/stats',A,async(q,r)=>{const n=async s=>(await run(s))[0].n;r.json({posts:await n('select count(*)::int n from posts'),published:await n(`select count(*)::int n from posts where status='published'`),drafts:await n(`select count(*)::int n from posts where status='draft'`),users:await n('select count(*)::int n from users'),views:await n('select coalesce(sum(views),0)::int n from posts'),top:await run('select id,title,views from posts order by views desc limit 5'),logs:await run('select who,action,ts as at from logs order by id desc limit 15')})});
// Uploads : 4 Mo (limite Vercel 4,5 Mo), extension + MIME + signature ; Vercel Blob si configuré, sinon Postgres
const ALLOW={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.webp':'image/webp','.pdf':'application/pdf','.zip':'application/zip'},MAGIC={'.png':'89504e47','.jpg':'ffd8ff','.jpeg':'ffd8ff','.gif':'47494638','.webp':'52494646','.pdf':'25504446','.zip':'504b0304'};
const up=multer({storage:multer.memoryStorage(),limits:{fileSize:4e6,files:1},fileFilter:(q,f,cb)=>{const e=path.extname(f.originalname).toLowerCase(),m=ALLOW[e];cb(null,!!m&&(m==='application/zip'?/zip/.test(f.mimetype):f.mimetype===m))}});
app.post('/api/admin/upload',A,up.single('file'),async(q,r)=>{if(!q.file)return r.status(400).json({error:'Fichier refusé (png, jpg, gif, webp, pdf, zip — 4 Mo max)'});const e=path.extname(q.file.originalname).toLowerCase(),b=q.file.buffer;if(!b.subarray(0,4).toString('hex').startsWith(MAGIC[e]))return r.status(400).json({error:'Contenu du fichier invalide'});
 const name=crypto.randomBytes(16).toString('hex')+e,mime=ALLOW[e];let url=null,data=null;
 if(process.env.BLOB_READ_WRITE_TOKEN)url=(await require('@vercel/blob').put(name,b,{access:'public',contentType:mime,addRandomSuffix:false})).url;else data=b.toString('base64');
 await run('insert into files values($1,$2,$3,$4,$5)',[name,url,data,b.length,mime]);await log(q,'upload '+name);r.json({stored:name,name:S(q.file.originalname,120),size:b.length})});
app.delete('/api/admin/upload/:s',A,async(q,r)=>{const f=(await run('select url from files where name=$1',[q.params.s]))[0];if(f?.url)await require('@vercel/blob').del(f.url);await run('delete from files where name=$1',[q.params.s]);await log(q,'delete file '+q.params.s);r.json({ok:true})});
app.get('/uploads/:n',async(q,r)=>{if(!/^[a-f0-9]{32}\.[a-z]{3,4}$/.test(q.params.n))return r.status(404).end();const f=(await run('select * from files where name=$1',[q.params.n]))[0];if(!f)return r.status(404).end();
 const buf=f.url?Buffer.from(await(await fetch(f.url)).arrayBuffer()):Buffer.from(f.data,'base64');r.set({'Content-Type':f.mime,'Cache-Control':'public,max-age=3600'});if(!f.mime.startsWith('image/'))r.set('Content-Disposition','attachment');r.send(buf)});
app.use((e,q,r,n)=>r.status(400).json({error:e.code==='LIMIT_FILE_SIZE'?'Fichier trop gros (4 Mo max)':'Requête invalide'}));
module.exports=app;
if(require.main===module){const D=path.join(__dirname,'../frontend/dist');app.use(express.static(D));app.listen(process.env.PORT||3000,()=>console.log('QSEKGET LEAK (local) :'+(process.env.PORT||3000)))}
