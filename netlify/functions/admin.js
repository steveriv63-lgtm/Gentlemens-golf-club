const crypto = require("node:crypto");
const { Pool } = require("pg");

const COOKIE = "ggc_admin_session";
const DURATION = 12 * 60 * 60;
const PATH = "/.netlify/functions/admin";

let pool;
function db() {
  if (!process.env.DATABASE_URL) {
    throw new Error("Database non configurato");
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
  return pool;
}

const esc = s => String(s ?? "").replace(
  /[&<>"']/g,
  c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c])
);

function page(content) {
  return `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Amministrazione | Gentlemen's Golf Club</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;background:#102c4d;font-family:Georgia,serif;color:#173553;padding:30px 15px}
header{text-align:center;color:#fff;margin:25px auto}
header small{color:#d5b479;letter-spacing:3px}
header h1{font-size:36px;margin:15px 0}
header p{color:#d5b479;font-style:italic}
main{width:min(100%,850px);margin:auto;background:#fffdf8;border-radius:15px;padding:clamp(20px,5vw,38px);box-shadow:0 15px 50px #061b35}
h2{font-size:25px;margin-top:0}
p{line-height:1.6}
label{display:block;font-weight:bold;margin:16px 0 8px}
input:not([type=hidden]),textarea{display:block;width:100%;padding:14px;border:1px solid #ccd3dc;border-radius:7px;font:16px Arial,sans-serif}
textarea{min-height:160px;resize:vertical}
button,.btn{display:inline-block;background:#173b65;color:white;border:0;border-radius:7px;padding:12px 20px;cursor:pointer;font-size:15px;text-decoration:none;margin-top:12px}
.danger{background:#a52828}
.error{color:#a52828}
article{border:1px solid #dce1e6;border-left:4px solid #b59660;padding:20px;margin:15px 0;border-radius:6px;overflow-wrap:anywhere}
article h3{margin:0 0 10px}
article p{white-space:pre-wrap}
article small{color:#697a8a}
details{margin-top:15px}
summary{cursor:pointer}
hr{border:0;border-top:1px solid #dce1e6;margin:30px 0}
footer{text-align:center;color:white;margin:25px}
footer a{color:white}
</style>
</head>
<body>
<header>
<small>GENTLEMEN'S GOLF CLUB</small>
<h1>Ufficio del Presidente</h1>
<p>Semm Secularum</p>
</header>
<main>${content}</main>
<footer><a href="/index.html">Torna al sito del Club</a></footer>
</body></html>`;
}

function response(statusCode, content, cookie) {
  return {
    statusCode,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      ...(cookie ? { "Set-Cookie": cookie } : {})
    },
    body: page(content)
  };
}

function redirect(cookie) {
  return {
    statusCode: 303,
    headers: {
      Location: PATH,
      "Cache-Control": "no-store",
      ...(cookie ? { "Set-Cookie": cookie } : {})
    },
    body: ""
  };
}

function sign(value, secret) {
  return crypto.createHmac("sha256", secret)
    .update("admin:" + value).digest("hex");
}

function validSession(event, secret) {
  const cookies = event.headers.cookie || "";
  const found = cookies.split(";").map(x => x.trim())
    .find(x => x.startsWith(COOKIE + "="));
  if (!found) return false;

  const token = found.slice(COOKIE.length + 1);
  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [expiry, signature] = parts;
  if (!/^\d+$/.test(expiry) || Number(expiry) <= Date.now()) return false;

  const expected = sign(expiry, secret);
  if (!/^[a-f0-9]{64}$/.test(signature)) return false;

  return crypto.timingSafeEqual(
    Buffer.from(signature, "hex"),
    Buffer.from(expected, "hex")
  );
}

function verifyPassword(password, stored) {
  const parts = stored.split(":");
  if (parts.length !== 4 || parts[0] !== "pbkdf2-sha256") return false;

  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 100000 || iterations > 1000000) return false;

  const salt = Buffer.from(parts[2], "base64");
  const expected = Buffer.from(parts[3], "base64");
  if (salt.length !== 16 || expected.length !== 32) return false;

  const actual = crypto.pbkdf2Sync(password, salt, iterations, 32, "sha256");
  return crypto.timingSafeEqual(actual, expected);
}

function login(error = "") {
  return `<h2>Accesso amministratore</h2>
  <p>Area riservata al Presidente del Club.</p>
  ${error ? `<p class="error">${esc(error)}</p>` : ""}
  <form method="post" action="${PATH}">
  <input type="hidden" name="action" value="login">
  <input type="password" name="password" placeholder="Password amministratore" autocomplete="current-password" maxlength="256" required>
  <button>Accedi</button>
  </form>`;
}

const logout = `<form method="post" action="${PATH}">
<input type="hidden" name="action" value="logout">
<button>Esci dall'amministrazione</button>
</form>`;

async function documentiAdmin() {
  const {rows} = await db().query("SELECT id,titolo,descrizione,nome_file FROM documenti ORDER BY id DESC");
  const fields = `<label>Titolo</label><input name="titolo" maxlength="200" required><label>Descrizione</label><textarea name="descrizione" maxlength="2000"></textarea><label>PDF (massimo 2 MB)</label><input type="file" name="pdf" accept="application/pdf,.pdf" required>`;
  return `<hr><h2>Gestione documenti del Club</h2><form method="post" enctype="multipart/form-data" action="${PATH}?documento=nuovo">${fields}<button>Pubblica PDF</button></form>` + rows.map(r => `<article><h3>${esc(r.titolo)}</h3><p>${esc(r.descrizione)}</p><small>${esc(r.nome_file)}</small><details><summary>Sostituisci documento</summary><form method="post" enctype="multipart/form-data" action="${PATH}?documento=${esc(r.id)}">${fields}<button>Sostituisci PDF</button></form></details><details><summary>Elimina documento</summary><form method="post" action="${PATH}"><input type="hidden" name="action" value="delete_doc"><input type="hidden" name="id" value="${esc(r.id)}"><button class="danger">Conferma eliminazione</button></form></details></article>`).join('');
}
async function uploadDocumento(event) {
  const id = event.queryStringParameters?.documento;
  if (id !== 'nuovo' && !/^[1-9]\d{0,18}$/.test(id || '')) return response(400,'<h2>Identificativo non valido</h2>');
  const raw = Buffer.from(event.body || '', event.isBase64Encoded ? 'base64' : 'utf8');
  if (raw.length > 2200000) return response(413,'<h2>File troppo grande</h2>');
  let form;
  try { form = await new Response(raw,{headers:{'Content-Type':event.headers['content-type'] || ''}}).formData(); } catch { return response(400,'<h2>Modulo non valido</h2>'); }
  const titolo = String(form.get('titolo') || '').trim(), descrizione = String(form.get('descrizione') || '').trim(), file = form.get('pdf');
  if (!titolo || titolo.length > 200 || descrizione.length > 2000 || !file || typeof file.arrayBuffer !== 'function' || file.size > 2097152) return response(400,'<h2>Dati o dimensione non validi</h2>');
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.subarray(0,5).toString() !== '%PDF-') return response(400,'<h2>Seleziona un PDF valido</h2>');
  const nome = String(file.name || 'documento.pdf').slice(0,200);
  if (id === 'nuovo') await db().query('INSERT INTO documenti(titolo,descrizione,nome_file,contenuto) VALUES($1,$2,$3,$4)',[titolo,descrizione,nome,bytes]);
  else await db().query('UPDATE documenti SET titolo=$1,descrizione=$2,nome_file=$3,contenuto=$4,data_pubblicazione=NOW() WHERE id=$5',[titolo,descrizione,nome,bytes,id]);
  return redirect();
}


const torneoFields = [["edizione", "Edizione", 200], ["destinazione", "Destinazione", 200], ["date", "Date del viaggio", 200], ["programma", "Programma giornaliero", 6000], ["golf", "Campi e orari di partenza", 4000], ["ristoranti", "Ristoranti e serate", 4000], ["partecipanti", "Partecipanti", 3000], ["regolamento", "Regolamento", 6000]];
async function torneoTable(){
 await db().query("CREATE TABLE IF NOT EXISTS torneo (id INTEGER PRIMARY KEY CHECK(id=1), bozza JSONB NOT NULL DEFAULT '{}'::jsonb, pubblicato JSONB, aggiornato TIMESTAMPTZ)");
}
async function torneoAdmin(){
 try {
 await torneoTable();
 const {rows}=await db().query('SELECT bozza,pubblicato FROM torneo WHERE id=1');
 const r=rows[0] || {}, v=r.bozza || {};
 const docs=(await db().query('SELECT id,titolo FROM documenti WHERE pubblicato=TRUE ORDER BY id DESC')).rows;
 const inputs=torneoFields.map(([k,label,max])=>`<label for="t_${k}">${label}</label>${max<=200?`<input id="t_${k}" name="${k}" maxlength="${max}" value="${esc(v[k])}">`:`<textarea id="t_${k}" name="${k}" maxlength="${max}">${esc(v[k])}</textarea>`}`).join('');
 const attachments=docs.map(d=>`<label><input style="display:inline;width:auto" type="checkbox" name="allegati" value="${esc(d.id)}" ${(v.allegati||[]).includes(String(d.id))?'checked':''}> ${esc(d.titolo)}</label>`).join('');
 return `<hr><h2>Prossima Gentlemen’s Cup</h2><p>${r.pubblicato?'Programma pubblicato. Le bozze non modificano la versione visibile ai soci.':'Nessun programma pubblicato.'}</p><form method="post" action="${PATH}">${inputs}<h3>Allegati PDF</h3><p>Seleziona i documenti già pubblicati nell’archivio del Club.</p>${attachments||'<p>Nessun PDF disponibile.</p>'}<button name="action" value="torneo_bozza">Salva bozza</button> <button name="action" value="torneo_pubblica">Pubblica programma / modifiche</button></form>`;
 } catch(e){console.error('Errore torneo:',e.code||'database');return '<hr><h2>Prossima Gentlemen’s Cup</h2><p>Gestione torneo temporaneamente non disponibile.</p>';}
}
async function saveTorneo(params,action){
 const v={};
 for(const [k,label,max] of torneoFields){v[k]=(params.get(k)||'').trim();if(v[k].length>max)return response(400,'<h2>Campo troppo lungo</h2>');}
 if(action==='torneo_pubblica' && (!v.edizione||!v.destinazione))return response(400,`<h2>Inserisci edizione e destinazione</h2><a href="${PATH}">Torna al pannello</a>`);
 v.allegati=[...new Set(params.getAll('allegati').filter(x=>/^[1-9]\d{0,18}$/.test(x)))].slice(0,100);
 await torneoTable();
 const publish=action==='torneo_pubblica';
 await db().query('INSERT INTO torneo(id,bozza,pubblicato,aggiornato) VALUES(1,$1::jsonb,CASE WHEN $2 THEN $1::jsonb ELSE NULL END,CASE WHEN $2 THEN NOW() ELSE NULL END) ON CONFLICT(id) DO UPDATE SET bozza=EXCLUDED.bozza,pubblicato=CASE WHEN $2 THEN EXCLUDED.bozza ELSE torneo.pubblicato END,aggiornato=CASE WHEN $2 THEN NOW() ELSE torneo.aggiornato END',[JSON.stringify(v),publish]);
 return redirect();
}

async function dashboard() {
  const result = await db().query(
    "SELECT id, titolo, messaggio, data_pubblicazione, pubblicata FROM comunicazioni ORDER BY data_pubblicazione DESC, id DESC"
  );

  const archive = result.rows.map(row => {
    const id = esc(row.id);
    const date = new Date(row.data_pubblicazione).toLocaleString(
      "it-IT", { timeZone: "Europe/Rome" }
    );

    return `<article>
    <h3>${esc(row.titolo)}</h3>
    <small>${esc(date)} · ${row.pubblicata ? "Pubblicata" : "Non pubblicata"}</small>
    <p>${esc(row.messaggio)}</p>
    <details>
    <summary>Modifica comunicazione</summary>
    <form method="post" action="${PATH}">
    <input type="hidden" name="action" value="edit">
    <input type="hidden" name="id" value="${id}">
    <label>Titolo</label>
    <input name="titolo" maxlength="200" value="${esc(row.titolo)}" required>
    <label>Messaggio</label>
    <textarea name="messaggio" maxlength="10000" required>${esc(row.messaggio)}</textarea>
    <button>Salva modifiche</button>
    </form>
    </details>
    <details>
    <summary>Elimina comunicazione</summary>
    <p>La cancellazione è definitiva.</p>
    <form method="post" action="${PATH}">
    <input type="hidden" name="action" value="delete">
    <input type="hidden" name="id" value="${id}">
    <button class="danger">Conferma eliminazione</button>
    </form>
    </details>
    </article>`;
  }).join("");

  return `<h2>Benvenuto, Presidente!</h2>
  <p>Da qui puoi gestire le comunicazioni del Club.</p>
  <a class="btn" href="/.netlify/functions/galleria-admin">Gestione Galleria Fotografica</a>
  <hr>
  <h2>Nuova comunicazione</h2>
  <form method="post" action="${PATH}">
  <input type="hidden" name="action" value="publish">
  <label>Titolo</label>
  <input name="titolo" maxlength="200" required>
  <label>Messaggio del Presidente</label>
  <textarea name="messaggio" maxlength="10000" required></textarea>
  <button>Pubblica comunicazione</button>
  </form>
  <hr>
  <h2>Archivio delle comunicazioni</h2>
  ${archive || "<p>Nessuna comunicazione presente.</p>"}
  ${await documentiAdmin()}${await torneoAdmin()}<hr>${logout}`;
}

exports.handler = async event => {
  const secret = process.env.AREA_SOCI_SESSION_SECRET;
  const hash = process.env.ADMIN_PASSWORD_HASH;

  if (!secret || !hash) {
    return response(503, "<h2>Amministrazione in preparazione</h2><p>Configurazione da completare.</p>");
  }

  const loggedIn = validSession(event, secret);

  try {
    if (event.httpMethod === "POST") {
      const origin = event.headers.origin;
      const host = event.headers.host;

      if (!origin || !host || origin !== "https://" + host) {
        return response(403, "<h2>Richiesta non autorizzata</h2>");
      }

      if (event.queryStringParameters?.documento) {
        if (!loggedIn) return response(401, login("Accedi nuovamente."));
        return await uploadDocumento(event);
      }
      const body = Buffer.from(
        event.body || "",
        event.isBase64Encoded ? "base64" : "utf8"
      ).toString("utf8");

      if (body.length > 150000) {
        return response(413, "<h2>Richiesta troppo lunga</h2>");
      }

      const params = new URLSearchParams(body);
      const action = params.get("action");

      if (action === "logout") {
        return redirect(
          `${COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`
        );
      }

      if (action === "login") {
        const password = params.get("password") || "";

        if (password.length <= 256 && verifyPassword(password, hash)) {
          const expiry = String(Date.now() + DURATION * 1000);
          const token = expiry + "." + sign(expiry, secret);

          return redirect(
            `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${DURATION}`
          );
        }

        return response(401, login("Password non corretta."));
      }

      if (!loggedIn) {
        return response(401, login("Accedi nuovamente."));
      }

      if (action === "torneo_bozza" || action === "torneo_pubblica") return await saveTorneo(params,action);
      const id = params.get("id") || "";
      const titolo = (params.get("titolo") || "").trim();
      const messaggio = (params.get("messaggio") || "").trim();

      if (action === "delete_doc") {
        if (!/^[1-9]\d{0,18}$/.test(id)) return response(400,"<h2>Identificativo non valido</h2>");
        await db().query("DELETE FROM documenti WHERE id=$1",[id]);
        return redirect();
      }
      if (action === "publish" || action === "edit") {
        if (!titolo || !messaggio || titolo.length > 200 || messaggio.length > 10000) {
          return response(400, "<h2>Dati non validi</h2><p>Controlla titolo e messaggio.</p>");
        }
      }

      if (action === "publish") {
        await db().query(
          "INSERT INTO comunicazioni (titolo, messaggio, pubblicata) VALUES ($1, $2, TRUE)",
          [titolo, messaggio]
        );
        return redirect();
      }

      if (action === "edit" || action === "delete") {
        if (!/^[1-9]\d{0,18}$/.test(id)) {
          return response(400, "<h2>Identificativo non valido</h2>");
        }
      }

      if (action === "edit") {
        await db().query(
          "UPDATE comunicazioni SET titolo=$1, messaggio=$2 WHERE id=$3",
          [titolo, messaggio, id]
        );
        return redirect();
      }

      if (action === "delete") {
        await db().query(
          "DELETE FROM comunicazioni WHERE id=$1",
          [id]
        );
        return redirect();
      }

      return response(400, "<h2>Richiesta non valida</h2>");
    }

    if (event.httpMethod !== "GET") {
      return response(405, "<h2>Metodo non consentito</h2>");
    }

    if (!loggedIn) {
      return response(200, login());
    }

    return response(200, await dashboard());

  } catch (error) {
    console.error("Errore amministrazione:", error.code || "database");
    return response(503,
      `<h2>Servizio temporaneamente non disponibile</h2>
      <p>Impossibile completare l'operazione. Riprova più tardi.</p>
      <a class="btn" href="${PATH}">Torna al pannello</a>
      ${logout}`);
  }
};
