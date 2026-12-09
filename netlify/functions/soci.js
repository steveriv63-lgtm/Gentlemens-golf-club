const crypto = require('node:crypto');
const { Pool } = require('pg');

let pool;
function docDb(){if(!pool) { pool=new Pool({connectionString:process.env.DATABASE_URL,max:2,connectionTimeoutMillis:5000,idleTimeoutMillis:10000}); pool.on("error", err => console.error("Connessione database interrotta:", err.code || "database")); }return pool;}
async function loadDocumenti(){try{const {rows}=await docDb().query('SELECT id,titolo,descrizione FROM documenti WHERE pubblicato=TRUE ORDER BY data_pubblicazione DESC,id DESC');return rows.map(r=>`<article style="border-top:1px solid #ddd;padding:18px 0"><h3>${esc(r.titolo)}</h3><p>${esc(r.descrizione)}</p><a href="/area-soci.html?pdf=${esc(r.id)}">Scarica PDF</a></article>`).join('') || '<p>Nessun documento presente.</p>';}catch(e){return '<p>Documenti temporaneamente non disponibili.</p>';}}
async function downloadPDF(id){if(!/^[1-9]\d{0,18}$/.test(id))return response(400,'Richiesta non valida');try{const {rows}=await docDb().query('SELECT contenuto,nome_file FROM documenti WHERE id=$1 AND pubblicato=TRUE',[id]);if(!rows.length)return response(404,'Documento non trovato');const r=rows[0];return {statusCode:200,isBase64Encoded:true,body:r.contenuto.toString('base64'),headers:{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="${String(r.nome_file).replace(/[^a-zA-Z0-9._-]/g,'_') || 'documento.pdf'}"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}};}catch(e){return response(503,'Documento temporaneamente non disponibile');}}


async function loadComunicazioni() {
  try {
    if (!process.env.DATABASE_URL) {
      throw new Error('Database non configurato');
    }

    if (!pool) {
      pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        max: 2,
        connectionTimeoutMillis: 5000,
        idleTimeoutMillis: 10000
      });
      pool.on("error", err => console.error("Connessione database interrotta:", err.code || "database"));
    }

    const result = await pool.query(
      'SELECT titolo, messaggio, data_pubblicazione FROM comunicazioni WHERE pubblicata = TRUE ORDER BY data_pubblicazione DESC, id DESC'
    );

    if (!result.rows.length) {
      return '<p><em>Nessuna comunicazione al momento.</em></p>';
    }

    return result.rows.map(row => `
      <div style="border-top:1px solid #ddd;padding:15px 0;overflow-wrap:anywhere">
        <h3>${esc(row.titolo)}</h3>
        <small>${esc(new Date(row.data_pubblicazione).toLocaleDateString('it-IT', {timeZone:'Europe/Rome'}))}</small>
        <p style="white-space:pre-wrap">${esc(row.messaggio)}</p>
      </div>
    `).join('');

  } catch (error) {
    console.error('Errore comunicazioni:', error.code || 'database');
    return '<p><em>Comunicazioni temporaneamente non disponibili.</em></p>';
  }
}
const DAYS = 30;
const COOKIE = 'ggc_soci_session';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const html = (title, body) => `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | Gentlemen’s Golf Club</title><style>
:root{--navy:#062747;--blue:#0c3a68;--gold:#c9a66b;--paper:#f7f6f2;--ink:#163b5b}*{box-sizing:border-box}body{margin:0;color:var(--ink);background:var(--paper);font-family:Arial,Helvetica,sans-serif}a{color:inherit}header{background:#fff;display:flex;align-items:center;justify-content:space-between;gap:20px;padding:20px max(5vw,20px);border-bottom:1px solid #e6e7e6}header strong{font:italic 25px Georgia,serif;color:var(--navy)}header a{text-decoration:none;font-size:14px;color:var(--blue)}header a:hover{text-decoration:underline}.hero{background:linear-gradient(110deg,rgba(3,25,48,.94),rgba(9,49,86,.86)),radial-gradient(ellipse at 75% 20%,#6e8b84,#0b345d 65%);color:#fff;text-align:center;padding:85px 20px 80px;border-bottom:5px solid var(--gold)}.eyebrow{font-size:12px;letter-spacing:.28em;text-transform:uppercase;color:#e3c99b;font-weight:bold}.hero h1{font:italic clamp(39px,6vw,66px) Georgia,serif;margin:16px 0 8px}.hero p{font:italic 21px Georgia,serif;margin:8px 0 0;color:#e3eaf0}.rule{width:72px;height:2px;background:var(--gold);margin:25px auto}.wrap{max-width:1050px;margin:-38px auto 60px;padding:0 20px;position:relative}.panel{background:#fff;padding:clamp(25px,4vw,46px);border:1px solid #e4e7e8;box-shadow:0 15px 40px #092e5117;border-radius:4px}.login-panel{max-width:570px;margin:auto}.panel h2{font:italic 31px Georgia,serif;color:var(--navy);margin:0 0 14px}.panel h3{font:italic 23px Georgia,serif;color:var(--navy);margin:0 0 10px}.panel p{line-height:1.7;color:#50657a}label{display:block;font-size:14px;font-weight:bold;margin:24px 0 9px}input[type=password]{display:block;width:100%;padding:15px;border:1px solid #9db0be;border-radius:3px;font-size:18px}input:focus{outline:2px solid var(--gold);outline-offset:2px}button,.btn{border:0;background:var(--blue);color:white;padding:15px 26px;border-radius:3px;font-weight:bold;font-size:15px;cursor:pointer;margin-top:18px}button:hover,.btn:hover{background:#15558f}.error{color:#a12636!important;font-weight:bold}.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:20px}.card{background:#fff;border:1px solid #e1e5e8;padding:28px 25px;border-top:4px solid var(--gold);min-height:215px}.card .num{font:italic 16px Georgia,serif;color:#ae8a52}.card p{font-size:14px;line-height:1.7;color:#586e81}.welcome{display:flex;justify-content:space-between;align-items:center;gap:15px;flex-wrap:wrap}.welcome p{margin-bottom:0}.logout button{margin:0;background:transparent;color:var(--blue);border:1px solid #a9b8c6;padding:11px 17px}.logout button:hover{background:#edf2f7}footer{background:var(--navy);color:#dbe7f2;text-align:center;padding:32px 15px;font:italic 19px Georgia,serif}footer small{display:block;font:12px Arial,sans-serif;color:#b9c9d8;margin-top:10px}@media(max-width:750px){.cards{grid-template-columns:1fr}.hero{padding:65px 15px 75px}header strong{font-size:20px}.wrap{margin-top:-30px}.card{min-height:0}}
</style></head><body><header><strong>Gentlemen’s Golf Club</strong><a href="/index.html">← Torna al sito</a></header><section class="hero"><div class="eyebrow">The Members’ Clubhouse</div><h1>Area Riservata ai Soci</h1><div class="rule"></div><p>Un Club. Una tradizione. Tanti amici.</p></section><main class="wrap">${body}</main><footer>Semm Secularum<small>Gentlemen’s Golf Club · Area Soci</small></footer></body></html>`;
const response = (statusCode, body, extra={}) => ({statusCode,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',...extra},body});
function sign(data,secret){return crypto.createHmac('sha256',secret).update(data).digest('base64url')}
function validSession(cookie,secret){const m=(cookie||'').match(/(?:^|;\s*)ggc_soci_session=([^;]+)/);if(!m)return false;const [exp,sig]=decodeURIComponent(m[1]).split('.');if(!exp||!sig||!/^[0-9]+$/.test(exp))return false;const expected=sign(exp,secret);const a=Buffer.from(sig),b=Buffer.from(expected);return a.length===b.length&&crypto.timingSafeEqual(a,b)&&Number(exp)>Date.now()&&Number(exp)<Date.now()+DAYS*86400000+60000}
function checkPassword(password,encoded){const parts=(encoded||'').split(':');if(parts.length!==3||parts[0]!=='pbkdf2-sha256')return false;const salt=Buffer.from(parts[1],'base64'),expected=Buffer.from(parts[2],'base64');if(salt.length!==16||expected.length!==32)return false;const actual=crypto.pbkdf2Sync(password,salt,210000,32,'sha256');return crypto.timingSafeEqual(actual,expected)}
const login=(error='')=>html('Accesso Soci',`<section class="panel login-panel"><div class="eyebrow" style="color:#a37f4a">Ingresso riservato</div><h2>Benvenuti nella Clubhouse</h2><p>Uno spazio dedicato ai Gentlemen. Inserisci la password condivisa del Club per entrare.</p>${error?`<p class="error" role="alert">${esc(error)}</p>`:''}<form method="post" action="/area-soci.html"><label for="password">Password del Club</label><input id="password" name="password" type="password" autocomplete="current-password" required maxlength="200"><button type="submit">Entra nella Clubhouse →</button></form><p><small>La sessione rimane valida fino a 30 giorni.</small></p></section>`);

const torneoFields = [["edizione", "Edizione", 200], ["destinazione", "Destinazione", 200], ["date", "Date del viaggio", 200], ["programma", "Programma giornaliero", 6000], ["golf", "Campi e orari di partenza", 4000], ["ristoranti", "Ristoranti e serate", 4000], ["partecipanti", "Partecipanti", 3000], ["regolamento", "Regolamento", 6000]];
async function loadTorneo(){
 try{
 const {rows}=await docDb().query('SELECT pubblicato,aggiornato FROM torneo WHERE id=1 AND pubblicato IS NOT NULL');
 if(!rows.length)return '<p><em>Programma in arrivo.</em></p>';
 const v=rows[0].pubblicato;
 const sections=torneoFields.slice(3).map(([k,label])=>v[k]?`<article style="border-top:1px solid #ddd;padding:22px 0;overflow-wrap:anywhere"><h3>${esc(label)}</h3><p style="white-space:pre-wrap">${esc(v[k])}</p></article>`:'').join('');
 const ids=Array.isArray(v.allegati)?v.allegati:[];
 const docs=ids.length?(await docDb().query('SELECT id,titolo FROM documenti WHERE pubblicato=TRUE AND id=ANY($1::bigint[]) ORDER BY id DESC',[ids])).rows:[];
 return `<div style="background:#062747;color:white;padding:25px;border-bottom:4px solid #c9a66b;overflow-wrap:anywhere"><h3 style="color:white">${esc(v.edizione||'')}</h3><h2 style="color:white">${esc(v.destinazione||'')}</h2><p style="color:#e3eaf0">${esc(v.date||'')}</p></div>${sections}${docs.length?'<h3>Allegati PDF</h3>'+docs.map(d=>`<p><a href="/area-soci.html?pdf=${esc(d.id)}">${esc(d.titolo)} – Scarica PDF</a></p>`).join(''):''}`;
 }catch(e){if(e.code==='42P01')return '<p><em>Programma in arrivo.</em></p>';console.error('Errore torneo:',e.code||'database');return '<p>Programma temporaneamente non disponibile.</p>';}
}

const members = async (section = '') => {
  const welcome = `
    <section class="panel welcome">
      <div>
        <div class="eyebrow" style="color:#a37f4a">
          Gentlemen’s Golf Club
        </div>
        <h2>Benvenuti, Gentlemen!</h2>
        <p>La nostra clubhouse privata: notizie, appuntamenti e vita del Club.</p>
      </div>
      <form class="logout" method="post" action="/area-soci.html">
        <input type="hidden" name="action" value="logout">
        <button type="submit">Esci dall’Area Soci</button>
      </form>
    </section>`;

  const back = `
    <p style="margin-top:30px">
      <a href="/area-soci.html"
         style="display:inline-block;background:#0c3a68;color:white;padding:14px 22px;text-decoration:none;border-radius:3px">
        ← Torna alla Clubhouse
      </a>
    </p>`;

  if (section === 'comunicazioni') {
    return html('Comunicazioni del Presidente', `
      <section class="panel">
        <div class="eyebrow" style="color:#a37f4a">01 / Dal Presidente</div>
        <h2>Comunicazioni del Presidente</h2>
        <p>Notizie, aggiornamenti e messaggi dedicati ai Gentlemen.</p>
        ${await loadComunicazioni()}
        ${back}
      </section>`);
  }

  if (section === 'documenti') {
    return html('Documenti del Club', `
      <section class="panel">
        <div class="eyebrow" style="color:#a37f4a">02 / La nostra storia</div>
        <h2>Documenti del Club</h2>
        <p>Statuto, verbali e documentazione sociale.</p>
        ${await loadDocumenti()}
        ${back}
      </section>`);
  }

  if (section === 'torneo') {
    return html('Prossima Gentlemen’s Cup', `
      <section class="panel">
        <div class="eyebrow" style="color:#a37f4a">03 / Sul green</div>
        <h2>Prossima Gentlemen’s Cup</h2>
        <p>Programma, campi da golf, appuntamenti e informazioni organizzative.</p>
        ${await loadTorneo()}
        ${back}
      </section>`);
  }

  const linkStyle = 'display:inline-block;background:#0c3a68;color:white;padding:12px 20px;text-decoration:none;border-radius:3px;margin-top:12px';

  return html('Clubhouse Soci', `
    ${welcome}
    <section class="cards">

      <article class="card">
        <div class="num">01 / Dal Presidente</div>
        <div style="font-size:36px;margin:20px 0">✉</div>
        <h3>Comunicazioni</h3>
        <p>Notizie, aggiornamenti e messaggi del Presidente.</p>
        <a style="${linkStyle}" href="/area-soci.html?sezione=comunicazioni">
          Accedi →
        </a>
      </article>

      <article class="card">
        <div class="num">02 / La nostra storia</div>
        <div style="font-size:36px;margin:20px 0">▤</div>
        <h3>Documenti del Club</h3>
        <p>Statuto, verbali e documentazione sociale.</p>
        <a style="${linkStyle}" href="/area-soci.html?sezione=documenti">
          Accedi →
        </a>
      </article>

      <article class="card">
        <div class="num">03 / Sul green</div>
        <div style="font-size:36px;margin:20px 0">⚑</div>
        <h3>Prossima Gentlemen’s Cup</h3>
        <p>Programma e informazioni sulla prossima edizione.</p>
        <a style="${linkStyle}" href="/.netlify/functions/soci?sezione=torneo">
          Accedi →
        </a>
      </article>

    </section>`);
};


exports.handler=async event=>{const secret=process.env.AREA_SOCI_SESSION_SECRET,encoded=process.env.AREA_SOCI_PASSWORD_HASH;if(!secret||secret.length<40||!encoded)return response(503,html('Configurazione necessaria','<section class="panel"><h2>Area Soci in preparazione</h2><p>L’accesso non è ancora configurato. Contatta il Presidente del Club.</p></section>'));const cookie=event.headers.cookie||event.headers.Cookie||'';if(event.httpMethod==='POST'){const body=Buffer.from(event.body||'',event.isBase64Encoded?'base64':'utf8').toString('utf8');if(body.length>1024)return response(413,login('Richiesta troppo lunga.'));const params=new URLSearchParams(body);if(params.get('action')==='logout')return response(303,'',{Location:'/area-soci.html','Set-Cookie':`${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`});const pass=params.get('password')||'';if(checkPassword(pass,encoded)){const exp=String(Date.now()+DAYS*86400000);return response(303,'',{Location:'/area-soci.html','Set-Cookie':`${COOKIE}=${exp}.${sign(exp,secret)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${DAYS*86400}`})}return response(401,login('Password non corretta. Riprova.'))}if(event.httpMethod!=='GET')return response(405,'Metodo non consentito');if(event.queryStringParameters?.pdf && validSession(cookie,secret))return await downloadPDF(event.queryStringParameters.pdf);return response(200,validSession(cookie,secret)?await members(event.queryStringParameters?.sezione || ''):login())};
