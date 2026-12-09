const {Pool}=require('pg');
const {getStore}=require('@netlify/blobs');
let pool;
function db(){if(!process.env.DATABASE_URL)throw Error('Database non configurato');if(!pool){pool=new Pool({connectionString:process.env.DATABASE_URL,max:2,connectionTimeoutMillis:5000,idleTimeoutMillis:10000});pool.on('error',()=>{});}return pool;}
function json(statusCode,data){return {statusCode,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'},body:JSON.stringify(data)};}
exports.handler=async e=>{
 if(e.httpMethod!=='GET')return json(405,{error:'Metodo non consentito'});
 try{
 const {rows}=await db().query('SELECT dati FROM ggc_galleria WHERE id=1');
 if(!rows.length)return json(503,{error:'Galleria non inizializzata'});
 const d=rows[0].dati;
 const key=e.queryStringParameters?.foto;
 if(key!==undefined){
 if(!/^[a-f0-9-]{36}$/.test(key)||!d.photos.some(p=>p.id===key&&p.src==='/.netlify/functions/galleria?foto='+key))return json(404,{error:'Foto non trovata'});
 const file=await getStore('ggc-foto').getWithMetadata(key,{type:'arrayBuffer',consistency:'strong'});
 if(!file||!file.data)return json(404,{error:'Foto non trovata'});
 const type=file.metadata?.type;
 if(!['image/jpeg','image/png','image/webp'].includes(type))return json(404,{error:'Formato non valido'});
 return {statusCode:200,isBase64Encoded:true,headers:{'Content-Type':type,'Cache-Control':'public, max-age=60','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"},body:Buffer.from(file.data).toString('base64')};
 }
 return json(200,{cats:d.cats.map(({id,name,description})=>({id,name,description})),photos:d.photos.map(({id,cat,src,caption,order})=>({id,cat,src,caption,order}))});
 }catch(err){console.error('Galleria pubblica:',err.code||'servizio');return json(503,{error:'Galleria temporaneamente non disponibile'});}
};
