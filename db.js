const bcrypt=require('bcryptjs');
const NOW=`(to_char(now() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'))`;let exec;
const SCHEMA=[`create table if not exists users(id serial primary key,email text unique,name text,hash text,role text default 'user',created text default ${NOW})`,
`create table if not exists categories(id serial primary key,name text unique)`,
`create table if not exists posts(id serial primary key,title text,description text,image text,content text,cat int,status text default 'draft',files text default '[]',views int default 0,created text default ${NOW},updated text default ${NOW})`,
`create table if not exists votes(uid int,pid int,v int,primary key(uid,pid))`,`create table if not exists settings(k text primary key,v text)`,
`create table if not exists logs(id serial primary key,who text,action text,ts text default ${NOW})`,`create table if not exists hits(k text,ts bigint)`,
`create table if not exists files(name text primary key,url text,data text,size int,mime text)`];
async function init(){
 if(process.env.DATABASE_URL){const sql=require('@neondatabase/serverless').neon(process.env.DATABASE_URL);exec=(t,p=[])=>sql.query(t,p)}
 else{const {PGlite}=await import('@electric-sql/pglite'),pg=new PGlite();exec=async(t,p=[])=>(await pg.query(t,p)).rows} // dev local uniquement
 for(const s of SCHEMA)await exec(s);
 for(const c of ['Data Leaks','Cybersecurity','Vulnerabilities','OSINT','Tools','Exploits & Research','Tutorials','News','Databases'])await exec('insert into categories(name) values($1) on conflict do nothing',[c]);
 await exec(`insert into settings values('title','QSEKGET LEAK') on conflict do nothing`);
 await exec(`insert into settings values('description','Leaks analysés, découvertes et ressources de cybersécurité pour apprendre et défendre.') on conflict do nothing`);
 await exec(`insert into settings values('rev','1') on conflict do nothing`);
 const e=(process.env.ADMIN_EMAIL||'').toLowerCase(),p=process.env.ADMIN_PASSWORD;
 if(e&&p&&!(await exec('select 1 from users where email=$1',[e])).length)await exec(`insert into users(email,name,hash,role) values($1,'admin',$2,'admin')`,[e,bcrypt.hashSync(p,12)]);
}
module.exports={ready:init(),run:(t,p)=>exec(t,p),NOW};
