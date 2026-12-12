"use strict";
const SESSION_KEY=window.SESSION_KEY||"cineq_sid";
const norm=s=>String(s).replace(/[\s-]/g,"").replace(/^\+63/,"0");
/* ===== Abstract Data Types (syllabus CO1: stacks, queues, priority queues, sets, maps) ===== */
class Stack{#a=[];push(x){this.#a.push(x)}pop(){return this.#a.pop()}get size(){return this.#a.length}toArray(){return[...this.#a]}}
class Queue{#a=[];enqueue(x){this.#a.push(x)}dequeue(){return this.#a.shift()}get size(){return this.#a.length}toArray(){return[...this.#a]}}
class PriorityQueue{#a=[];enqueue(x,p){this.#a.push({x,p});this.#a.sort((m,n)=>n.p-m.p||m.x.ts-n.x.ts)}dequeue(){return this.#a.shift()?.x}get size(){return this.#a.length}toArray(){return this.#a.map(e=>e.x)}}

/* ===== Helpers ===== */
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const peso=n=>"₱"+Number(n).toLocaleString("en-PH",{minimumFractionDigits:0,maximumFractionDigits:2});
const pad=n=>String(n).padStart(2,"0");
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const ROWS="ABCDEF".split(""),COLS=8,DISC={regular:0,senior:.2,pwd:.2};
let toastT;function toast(m){const t=$("#toast");t.textContent=m;t.style.display="block";clearTimeout(toastT);toastT=setTimeout(()=>t.style.display="none",3200)}

/* ===== Persistence (JSON, syllabus: json_encode / json_decode) ===== */
const KEY="cineq_db_v2";let db,sid=null,fails=0,lockUntil=0,armed=null;
const POSTERS={"Spider-Man: No Way Home":"images/spiderman.jpg","How to Train Your Dragon":"images/dragon.jpg","The Dark Knight":"images/darkknight.jpg","Pacific Rim":"images/pacificrim.jpg","Godzilla vs. Kong":"images/godzilla.jpg","Pokémon the Movie: Hoopa and the Clash of Ages":"images/pokemon.jpg"};
const SEED=[["Spider-Man: No Way Home","Action",148,"PG-13",320,355],["How to Train Your Dragon","Animation",98,"PG",260,195],["The Dark Knight","Action",152,"PG-13",300,225],["Pacific Rim","Sci-Fi",131,"PG-13",300,190],["Godzilla vs. Kong","Monster",113,"PG-13",310,25],["Pokémon the Movie: Hoopa and the Clash of Ages","Animation",94,"G",240,280]]
 .map((m,i)=>({id:i+1,title:m[0],genre:m[1],mins:m[2],rating:m[3],price:m[4],hue:m[5],img:POSTERS[m[0]],times:["1:00 PM","4:00 PM","7:30 PM"]}));
function load(){try{db=JSON.parse(localStorage.getItem(KEY))}catch{db=null}
 if(!db||typeof db!=="object"||!Array.isArray(db.users)||!Array.isArray(db.movies)||!Array.isArray(db.bookings)||!Array.isArray(db.waitlist))db={users:[],movies:SEED,bookings:[],waitlist:[],notices:[],seq:100};
 if(!Array.isArray(db.notices))db.notices=[];
 if(!Array.isArray(db.snacks))db.snacks=[{id:1,name:"Popcorn",price:120,stock:50},{id:2,name:"Drinks",price:70,stock:80},{id:3,name:"Nachos",price:150,stock:30}];if(!(db.seq>0))db.seq=100;
 db.users.forEach(u=>{if(u.role==="admin")u.role="staff"});
 db.movies.forEach(m=>{if(!m.img&&POSTERS[m.title])m.img=POSTERS[m.title]});
 try{sid=+sessionStorage.getItem(SESSION_KEY)||null}catch{}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(db))}catch{}}
/* The customer page and staff panel run in separate tabs, each with its own in-memory copy of db.
   Re-read the shared copy before every change (and whenever the other tab saves) so one tab can't overwrite the other. */
function sync(){const keep=sid;load();sid=keep}
window.addEventListener("storage",e=>{if(e.key!==KEY||typeof render!=="function")return;sync();
 const a=document.activeElement;if(a&&a.matches("input,select,textarea")&&!a.closest("#modal"))return;   /* don't wipe a form someone is typing in */
 render()});
const activity=new Queue(),selected=new Set();
function log(m){activity.enqueue(`${new Date().toLocaleTimeString()} · ${m}`);if(activity.size>8)activity.dequeue()}
const movieMap=()=>new Map(db.movies.map(m=>[m.id,m]));

/* ===== OOP: Auth (login, logout, sessions, password hashing) ===== */
class Auth{
 static async hash(p,salt){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(salt+p));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
 static get user(){return db.users.find(u=>u.id===sid)||null}
 static start(id){sid=id;try{sessionStorage.setItem(SESSION_KEY,id)}catch{}}
 static async register(f){
  const e=[];if(f.name.trim().length<2)e.push("Enter your full name.");
  if(!/^[a-z0-9_]{3,20}$/i.test(f.username))e.push("Username: 3–20 letters, numbers or underscore.");
  if(db.users.some(u=>u.username.toLowerCase()===f.username.toLowerCase()))e.push("Username is already taken.");
  if(!/^(09|\+639)\d{9}$/.test(f.mobile.replace(/[\s-]/g,"")))e.push("Enter a valid PH mobile number (09XXXXXXXXX).");
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email))e.push("Enter a valid email.");
  if(f.pass.length<6)e.push("Password needs at least 6 characters.");
  if(f.pass!==f.pass2)e.push("Passwords do not match.");
  if(e.length)return e;
  const salt=crypto.getRandomValues(new Uint32Array(2)).join("-");
  const u={id:db.seq++,name:f.name.trim(),username:f.username,mobile:norm(f.mobile),email:f.email,role:"user",salt,hash:await Auth.hash(f.pass,salt)};
  db.users.push(u);save();Auth.start(u.id);log(`${u.username} registered`);return[]}
 static async login(un,pw){
  if(Date.now()<lockUntil)return"Too many attempts. Wait a few seconds.";
  const u=db.users.find(x=>x.username.toLowerCase()===un.toLowerCase());
  if(u&&u.hash===await Auth.hash(pw,u.salt)){fails=0;Auth.start(u.id);log(`${u.username} logged in`);return""}
  if(++fails>=5){lockUntil=Date.now()+30000;fails=0}return"Invalid username or password."}
 static logout(){sid=null;try{sessionStorage.removeItem(SESSION_KEY)}catch{};selected.clear()}
}
/* Snacks: stock is taken when a booking is made and returned if staff deny it. The discount applies to tickets only. */
const snackTotal=b=>(b.snacks||[]).reduce((s,x)=>s+x.price*x.qty,0);
const snackText=b=>(b.snacks||[]).map(x=>`${x.qty}× ${x.name}`).join(", ");
function moveStock(list,dir){(list||[]).forEach(x=>{const s=db.snacks.find(s=>s.id===x.id);if(s)s.stock=Math.max(0,s.stock+dir*x.qty)})}
/* Role check: staff = "admin" role, manager = "manager" role */
const hasRole=r=>Auth.user?.role===r;
const isStaffUser=()=>hasRole("staff")||hasRole("manager"); /* manager can do everything staff can */
async function seedAdmin(){const add=async(role,username,name,pw)=>{if(db.users.some(u=>u.username===username))return;const salt="seed-"+username;
 db.users.push({id:db.seq++,name,username,email:username+"@cineq.test",cat:"regular",role,salt,hash:await Auth.hash(pw,salt)})};
 await add("manager","manager","Theater Manager","manager123");await add("staff","staff1","Staff 1","staff1123");await add("staff","staff2","Staff 2","staff2123");save()}

/* ===== Poster upload: resize to 400x600 JPEG data URI ===== */
function resizePoster(file){return new Promise((ok,no)=>{const r=new FileReader();r.onerror=no;r.onload=()=>{const im=new Image();im.onerror=no;im.onload=()=>{const c=document.createElement("canvas");c.width=400;c.height=600;const x=c.getContext("2d"),s=Math.max(400/im.width,600/im.height),w=im.width*s,h=im.height*s;x.drawImage(im,(400-w)/2,(600-h)/2,w,h);ok(c.toDataURL("image/jpeg",.82))};im.src=r.result};r.readAsDataURL(file)})}

/* ===== Booking logic ===== */
const taken=(mid,d,t,skip)=>{const s=new Set();db.bookings.filter(b=>(b.status==="confirmed"||b.status==="pending")&&b.movieId===mid&&b.date===d&&b.time===t&&b.id!==skip).forEach(b=>b.seats.forEach(x=>s.add(x)));return s};
const passed=(d,t)=>{const[y,m,dd]=d.split("-").map(Number);let[hm,ap]=t.split(" ");let[h,mi]=hm.split(":").map(Number);if(ap==="PM"&&h<12)h+=12;if(ap==="AM"&&h===12)h=0;return new Date(y,m-1,dd,h,mi)<new Date()};
function promote(key){const pq=new PriorityQueue();db.waitlist.filter(w=>w.key===key).forEach(w=>pq.enqueue(w,w.pri));
 const w=pq.dequeue();if(!w)return;db.waitlist=db.waitlist.filter(x=>x!==w);
 const[mid,d,t]=key.split("|");const m=movieMap().get(+mid);
 db.notices.push({id:db.seq++,contact:w.contact,uid:w.uid,key,msg:`A seat opened up for ${m?m.title:"a movie"} on ${d} at ${t}. Book it before it’s gone!`});log("waitlist promoted from priority queue")}
/* Accepted bookings are locked: nobody (staff or manager) can cancel them. Pending ones are handled with Accept/Deny.
   These return true only if something really changed, so the UI never reports a success that didn't happen. */
function acceptBooking(id){if(!isStaffUser()){toast("Staff login required.");return false}const b=db.bookings.find(x=>x.id===id);if(!b||b.status!=="pending"){toast("That booking was already handled.");return false}
 if(passed(b.date,b.time)){toast("This show has already started. Deny the booking instead.");return false}
 b.status="confirmed";b.by=Auth.user.username;save();log(`${b.ref} accepted by ${b.by}`);return true}
function denyBooking(id){if(!isStaffUser()){toast("Staff login required.");return false}const b=db.bookings.find(x=>x.id===id);if(!b||b.status!=="pending"){toast("That booking was already handled.");return false}
 b.status="denied";b.by=Auth.user.username;moveStock(b.snacks,1);promote(`${b.movieId}|${b.date}|${b.time}`);save();log(`${b.ref} denied by ${b.by}`);return true}
function twice(k){if(armed===k){armed=null;return true}armed=k;toast("Click again to confirm.");setTimeout(()=>{if(armed===k)armed=null},3000);return false}

