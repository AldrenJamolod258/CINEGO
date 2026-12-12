"use strict";
/* ===== CineGo staff panel: ONE login for staff and manager, access depends on role =====
   staff   -> Bookings & Waitlist (accept / deny)
   manager -> everything staff has + Ticket Sales + Snack Sales + Movie Management + Snacks            */
const tabs={desk:{label:"Bookings & Waitlist",mgr:false},sales:{label:"Ticket Sales",mgr:true},snacksales:{label:"Snack Sales",mgr:true},movies:{label:"Movie Management",mgr:true},snacks:{label:"Snacks",mgr:true}};
const isMgr=()=>hasRole("manager");
const allowed=k=>tabs[k]&&(!tabs[k].mgr||isMgr());
const tab=()=>{const h=location.hash.slice(1);return allowed(h)?h:"desk"};
function vLogin(){return`<div class="hero"><h1>Staff Login</h1><p>Box-office staff and manager sign in here.</p></div><form class="card" id="fLogin" style="max-width:420px"><label for="uLogin">Username</label><input id="uLogin" name="u" autocomplete="username" required><label for="pLogin">Password</label><input id="pLogin" name="p" type="password" autocomplete="current-password" required><div class="err" id="eLogin"></div><button>Sign in</button><p class="meta"><a href="index.html">&larr; Back to home</a></p></form>`}
function vDesk(){const mm=movieMap(),act=db.bookings.filter(b=>b.status==="confirmed"),pend=db.bookings.filter(b=>b.status==="pending"),list=[...db.bookings].sort((x,y)=>(y.status==="pending")-(x.status==="pending"));
return`<div class="hero"><h1>Staff Desk</h1><p>${pend.length} waiting for your decision · ${act.length} accepted bookings · ${db.waitlist.length} on waitlists</p></div><div class="card wrap" ><h3>All bookings</h3><table><tr><th>Ref</th><th>Customer</th><th>Movie</th><th>Show</th><th>Seats</th><th>Total</th><th></th></tr>${list.map(b=>{const m=mm.get(b.movieId);return`<tr><td>${esc(b.ref)}</td><td>${esc(b.name||"?")}</td><td>${esc(m?m.title:"?")}</td><td>${esc(b.date)} ${esc(b.time)}</td><td>${b.seats.map(esc).join(", ")}${snackText(b)?`<div class="meta">Snacks: ${esc(snackText(b))}</div>`:""}</td><td>${peso(b.total)}</td><td>${b.status==="pending"?`<button class="sm" data-act="accept" data-id="${b.id}">Accept</button> <button class="alt sm" data-act="deny" data-id="${b.id}">Deny</button>`:b.status==="confirmed"?"Accepted (locked)":(b.status==="denied"?"Denied":"Cancelled")}</td></tr>`}).join("")||'<tr><td colspan="7" class="meta">None yet.</td></tr>'}</table></div><div class="card wrap" style="margin-top:1rem"><h3>Waitlist (call these customers when a seat opens)</h3><table><tr><th>Name</th><th>Mobile</th><th>Show</th><th>Priority</th></tr>${[...db.waitlist].sort((x,y)=>y.pri-x.pri||x.ts-y.ts).map(w=>{const[i,d,t]=w.key.split("|");return`<tr><td>${esc(w.name||"?")}</td><td>${esc(w.contact)}</td><td>${esc(mm.get(+i)?.title||"?")} · ${esc(d)} ${esc(t)}</td><td>${w.pri?"Senior/PWD":"Regular"}</td></tr>`}).join("")||'<tr><td colspan="4" class="meta">Nobody waiting.</td></tr>'}</table></div>`}
const tableCard=(title,heads,rows,empty)=>`<div class="card wrap" style="margin-top:1rem"><h3>${title}</h3><table><tr>${heads.map(h=>`<th>${h}</th>`).join("")}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")||`<tr><td colspan="${heads.length}" class="meta">${empty}</td></tr>`}</table></div>`;
/* Both histories count accepted bookings only, newest first */
const sold=()=>db.bookings.filter(b=>b.status==="confirmed").reverse();
function vSales(){const mm=movieMap(),ok=sold(),title=b=>mm.get(b.movieId)?.title||"(removed movie)",amt=b=>b.total-snackTotal(b);
 const tix=ok.reduce((n,b)=>n+b.seats.length,0),byM=new Map();
 ok.forEach(b=>{const a=byM.get(title(b))||{n:0,r:0};a.n+=b.seats.length;a.r+=amt(b);byM.set(title(b),a)});
 return`<div class="hero"><h1>Ticket Sales History</h1><p>${peso(ok.reduce((n,b)=>n+amt(b),0))} from ${tix} tickets · ${ok.length} bookings · ${db.bookings.filter(b=>b.status==="cancelled"||b.status==="denied").length} cancelled/denied</p></div>`
 +tableCard("By movie",["Movie","Tickets","Revenue"],[...byM].sort((a,b)=>b[1].r-a[1].r).map(([t,a])=>[esc(t),a.n,peso(a.r)]),"No ticket sales yet.")
 +tableCard("Every sale",["Ref","Customer","Movie","Show","Seats","Amount"],ok.map(b=>[esc(b.ref),esc(b.name||"?"),esc(title(b)),`${esc(b.date)} ${esc(b.time)}`,b.seats.map(esc).join(", "),peso(amt(b))]),"No ticket sales yet.")}
function vSnackSales(){const ok=sold().filter(b=>b.snacks?.length),byS=new Map();
 ok.forEach(b=>b.snacks.forEach(x=>{const a=byS.get(x.name)||{n:0,r:0};a.n+=x.qty;a.r+=x.qty*x.price;byS.set(x.name,a)}));
 return`<div class="hero"><h1>Snack Sales History</h1><p>${peso(ok.reduce((n,b)=>n+snackTotal(b),0))} from ${[...byS.values()].reduce((n,a)=>n+a.n,0)} items · ${ok.length} orders</p></div>`
 +tableCard("By snack",["Snack","Sold","Revenue"],[...byS].sort((a,b)=>b[1].r-a[1].r).map(([t,a])=>[esc(t),a.n,peso(a.r)]),"No snack sales yet.")
 +tableCard("Every order",["Ref","Customer","Show","Items","Amount"],ok.map(b=>[esc(b.ref),esc(b.name||"?"),`${esc(b.date)} ${esc(b.time)}`,esc(snackText(b)),peso(snackTotal(b))]),"No snack sales yet.")}
function vMovieMgmt(){return`<div class="hero"><h1>Movie Management</h1></div><form class="card" id="fMovie"><h3>Add / edit movie</h3><input type="hidden" name="id"><div class="row"><div><label>Title</label><input name="title" required></div><div><label>Genre</label><input name="genre" required></div><div><label>Minutes</label><input name="mins" type="number" min="30" max="300" required></div><div><label>Rating</label><input name="rating" value="PG" required></div><div><label>Price (₱)</label><input name="price" type="number" min="50" max="2000" required></div><div><label>Showtimes (comma-separated)</label><input name="times" value="1:00 PM, 4:00 PM, 7:30 PM" required></div><div><label>Poster image (JPG/PNG, optional)</label><input name="img" type="file" accept="image/*"></div></div><div class="err" id="eMovie"></div><button class="gold">Save movie</button> <button type="reset" class="alt">Clear</button></form><div class="card wrap" style="margin-top:1rem"><h3>Movies</h3><table><tr><th>Title</th><th>Price</th><th>Times</th><th></th></tr>${db.movies.map(m=>`<tr><td>${esc(m.title)}</td><td>${peso(m.price)}</td><td>${m.times.map(esc).join(", ")}</td><td><button class="alt sm" data-act="mEdit" data-id="${m.id}">Edit</button> <button class="sm" data-act="mDel" data-id="${m.id}">Delete</button></td></tr>`).join("")}</table></div>`}
function vSnackMgmt(){return`<div class="hero"><h1>Snacks</h1><p>Set the price and how many are available. 0 shows as sold out.</p></div><form class="card" id="fSnack"><h3>Add / edit snack</h3><input type="hidden" name="id"><div class="row"><div><label>Name</label><input name="name" required></div><div><label>Price (₱)</label><input name="price" type="number" min="1" max="2000" required></div><div><label>Available</label><input name="stock" type="number" min="0" max="9999" step="1" required></div></div><button class="gold" style="margin-top:.8rem">Save snack</button> <button type="reset" class="alt">Clear</button></form><div class="card wrap" style="margin-top:1rem"><table><tr><th>Name</th><th>Price</th><th>Available</th><th></th></tr>${db.snacks.map(s=>`<tr><td>${esc(s.name)}</td><td>${peso(s.price)}</td><td>${s.stock||"Sold out"}</td><td><button class="alt sm" data-act="sEdit" data-id="${s.id}">Edit</button> <button class="sm" data-act="sDel" data-id="${s.id}">Delete</button></td></tr>`).join("")||'<tr><td colspan="4" class="meta">No snacks yet. Add one above.</td></tr>'}</table></div>`}
function render(){const u=Auth.user,ok=u&&(u.role==="staff"||u.role==="manager");
 $("#nav").innerHTML=ok?Object.entries(tabs).filter(([k])=>allowed(k)).map(([k,v])=>`<a href="#${k}" class="${tab()===k?"on":""}">${v.label}</a>`).join(""):"";
 $("#who").innerHTML=ok?`<span class="meta">${esc(u.name)} <span class="pill">${u.role==="manager"?"MANAGER":"STAFF"}</span></span> <button class="alt sm" data-act="logout">Log out</button>`:"";
 $("#main").innerHTML=ok?{desk:vDesk,sales:vSales,snacksales:vSnackSales,movies:vMovieMgmt,snacks:vSnackMgmt}[tab()]():vLogin()}
document.addEventListener("click",async e=>{const el=e.target.closest("[data-act]");if(!el)return;const a=el.dataset.act,id=+el.dataset.id||el.dataset.id;
 if(a==="logout"){Auth.logout();return render()}
 sync();   /* the customer page may have changed things since this tab loaded */
 if(!isStaffUser())return render();
 if(a==="accept"){if(acceptBooking(id))toast("Booking accepted.");return render()}
 if(a==="deny"){if(twice("d"+id)){if(denyBooking(id))toast("Booking denied.");render()}return}
 if(!isMgr())return toast("Manager only.");   /* movie actions below are manager-only */
 if(a==="sEdit"){const s=db.snacks.find(x=>x.id===id),f=$("#fSnack");if(!s)return render();for(const k of["id","name","price","stock"])f.elements[k].value=s[k];f.scrollIntoView({behavior:"smooth"});return}
 if(a==="sDel"){if(twice("s"+id)){db.snacks=db.snacks.filter(s=>s.id!==id);save();toast("Snack deleted.");render()}return}
 if(a==="mEdit"){const m=db.movies.find(x=>x.id===id),f=$("#fMovie");if(!m)return render();for(const k of["id","title","genre","mins","rating","price"])f.elements[k].value=m[k];f.elements.times.value=m.times.join(", ");f.scrollIntoView({behavior:"smooth"});return}
 if(a==="mDel"){const busy=db.bookings.some(b=>b.movieId===id&&(b.status==="pending"||b.status==="confirmed")&&!passed(b.date,b.time));
  if(busy)return toast("This movie has upcoming bookings. Deny pending ones; accepted ones are locked until the show has passed.");
  if(twice("m"+id)){db.movies=db.movies.filter(m=>m.id!==id);db.waitlist=db.waitlist.filter(w=>w.key.split("|")[0]!==String(id));save();toast("Movie deleted.");render()}return}
});
document.addEventListener("submit",async e=>{e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f));
 const fid=f.getAttribute("id");   /* the movie form has a field named "id" that shadows form.id */
 if(fid!=="fLogin")sync();
 if(fid==="fLogin"){const r=await Auth.login(d.u.trim(),d.p);if(r)return $("#eLogin").textContent=r;
  if(!isStaffUser()){Auth.logout();return $("#eLogin").textContent="Staff or manager accounts only."}render()}
 if(fid==="fSnack"){if(!isMgr())return toast("Manager only.");
  const o={name:d.name.trim(),price:+d.price,stock:Math.floor(+d.stock)};if(!o.name)return toast("Enter a snack name.");
  if(d.id){const s=db.snacks.find(s=>s.id===+d.id);if(!s)return toast("That snack no longer exists.");Object.assign(s,o)}else db.snacks.push({id:db.seq++,...o});
  save();toast("Snack saved.");return render()}
 if(fid==="fMovie"){if(!isMgr())return toast("Manager only.");
  const times=d.times.split(",").map(s=>s.trim().toUpperCase()).filter(Boolean);
  if(!times.length||!times.every(t=>/^(0?[1-9]|1[0-2]):[0-5]\d (AM|PM)$/.test(t)))return $("#eMovie").textContent="Showtimes must look like 7:30 PM, separated by commas.";
  const o={title:d.title.trim(),genre:d.genre.trim(),mins:+d.mins,rating:d.rating.trim(),price:+d.price,times};
  const file=f.elements.img.files[0];if(file){if(!file.type.startsWith("image/"))return $("#eMovie").textContent="Poster must be an image file.";try{o.img=await resizePoster(file)}catch{return $("#eMovie").textContent="Could not read that image."}}
  if(d.id){const m=db.movies.find(m=>m.id===+d.id);if(!m)return $("#eMovie").textContent="That movie no longer exists.";Object.assign(m,o)}else db.movies.push({id:db.seq++,hue:Math.floor(Math.random()*360),...o});
  save();toast("Movie saved.");render()}});
document.addEventListener("reset",e=>{const f=e.target.getAttribute("id");if(f==="fMovie"||f==="fSnack")e.target.elements.id.value="";if(f==="fMovie")$("#eMovie").textContent=""},true);   /* reset does not bubble, so listen in the capture phase */
window.addEventListener("hashchange",render);
(async()=>{load();await seedAdmin();render()})();
