"use strict";
/* ===== CineGo customer site: book as a guest, or log in (optional) to get "My Bookings" ===== */
let receipt=null,pendingBook=null;
const routes={movies:1,bookings:1,login:1,register:1};
const me=()=>{const u=Auth.user;return u&&u.role==="user"?u:null};   /* the logged-in customer (never staff) */
/* Guests get a random ID saved in this browser, so their bookings have an owner. "My Bookings" needs an account. */
let gid=null;const guestId=()=>{if(!gid){try{gid=localStorage.getItem("cineq_guest")}catch{}
 if(!gid){gid="g-"+crypto.getRandomValues(new Uint32Array(2)).join("-");try{localStorage.setItem("cineq_guest",gid)}catch{}}}return gid};
const owner=()=>me()?.id??guestId();
function view(){const h=location.hash.slice(1),r=h in routes?h:"movies",u=me();return (u&&(r==="login"||r==="register"))||(!u&&r==="bookings")?"movies":r}
/* Redraw the pop-up but leave the dropdown or date box you're using in place, so it keeps focus and half-typed dates */
function drawModal(html){const box=$("#modal"),a=document.activeElement;
 if(!html||!a||!box.contains(a)||!a.matches("#bDate,#bTime,#bCat"))return void(box.innerHTML=html);
 const next=document.createElement("div");next.innerHTML=html;
 const patch=(old,neu)=>{if(old===a){if(a.tagName==="SELECT"){a.innerHTML=neu.innerHTML;a.value=neu.value}return}
  if(!old.contains(a))return old.replaceWith(neu);const n=[...neu.children];[...old.children].forEach((x,i)=>patch(x,n[i]))};
 patch(box.firstElementChild,next.firstElementChild)}
function render(){const sc=$("#modal .modal")?.scrollTop||0,u=me(),r=view();
 $("#nav").innerHTML=`<a href="#movies" class="${r==="movies"?"on":""}">Now Showing</a>`+(u?`<a href="#bookings" class="${r==="bookings"?"on":""}">My Bookings</a>`:"");
 $("#who").innerHTML=(u?`<span class="meta">Hi, ${esc(u.name.split(" ")[0])}</span> <button class="alt sm" data-act="logout">Log out</button>`:`<a href="#login" class="meta">Log in</a> <a href="#register" class="meta">Sign up</a>`)+``;
 $("#main").innerHTML={movies:vMovies,bookings:vBookings,login:vLogin,register:vRegister}[r]();drawModal(receipt?vReceipt():bk?vModal():"");
 const m=$("#modal .modal");if(m)m.scrollTop=sc;document.body.style.overflow=m?"hidden":""}
const freeSeats=(mid,d,t,skip)=>{const tk=taken(mid,d,t,skip);return ROWS.flatMap(r=>Array.from({length:COLS},(_,i)=>r+(i+1))).filter(s=>!tk.has(s))};
const seatsToday=m=>{const d=ymd(new Date());return m.times.map(t=>`<div>${esc(t)} · ${passed(d,t)?"started today":`${freeSeats(m.id,d,t).length} of ${ROWS.length*COLS} seats left today`}</div>`).join("")};
function vMovies(){return`<div class="hero"><h1>Tonight at <span style="color:var(--acc)">CineGo</span></h1><p>${me()?"Pick a film, choose your seats, and get your ticket reference in seconds.":"Pick a film and reserve your seats. No account needed."}</p></div>
<div class="grid">${db.movies.map(m=>`<div class="card movie"><div class="poster" style="background:${m.img?`url('${esc(m.img)}') center/cover`:`linear-gradient(160deg,hsl(${m.hue} 60% 38%),hsl(${(m.hue+45)%360} 70% 12%))`}" role="img" aria-label="${esc(m.title)} poster">${m.img?"":esc(m.title)}</div>
<div class="in"><div class="meta"><span class="pill">${esc(m.rating)}</span> ${esc(m.genre)} · ${m.mins} min</div><div class="meta">${seatsToday(m)}</div><strong>${peso(m.price)}</strong><button style="margin-top:auto" data-act="book" data-id="${m.id}">Reserve seats</button></div></div>`).join("")||'<p class="meta">No movies yet.</p>'}</div>`}

const STATUS={pending:"Waiting for staff",confirmed:"Accepted ✔",denied:"Denied",cancelled:"Cancelled"};
function vBookings(){const u=me(),mm=movieMap(),mine=db.bookings.filter(b=>b.userId===owner()).reverse(),
 notes=db.notices.filter(n=>n.uid===owner()&&(!n.key||!passed(...n.key.split("|").slice(1))));
 return`<div class="hero"><h1>My Bookings</h1><p>${esc(u.name)} · ${esc(u.mobile)}</p></div>${notes.map(n=>`<p class="card notice">${esc(n.msg)}</p>`).join("")}
<div class="card wrap"><table><tr><th>Ref</th><th>Movie</th><th>Show</th><th>Seats</th><th>Total</th><th>Status</th></tr>${mine.map(b=>`<tr><td>${esc(b.ref)}</td><td>${esc(mm.get(b.movieId)?.title||"?")}</td><td>${esc(b.date)} ${esc(b.time)}</td><td>${b.seats.map(esc).join(", ")}${snackText(b)?`<div class="meta">${esc(snackText(b))}</div>`:""}</td><td>${peso(b.total)}</td><td>${esc(STATUS[b.status]||b.status)}</td></tr>`).join("")||'<tr><td colspan="6" class="meta">No bookings yet. Pick a movie on Now Showing.</td></tr>'}</table></div>`}
function vLogin(){return`<div class="hero"><h1>Log in</h1><p>${pendingBook?"Log in to reserve your seats.":"Welcome back."}</p></div><form class="card" id="fLogin" style="max-width:420px"><label for="uLogin">Username</label><input id="uLogin" name="u" autocomplete="username" required><label for="pLogin">Password</label><input id="pLogin" name="p" type="password" autocomplete="current-password" required><div class="err" id="eLogin"></div><button>Log in</button><p class="meta">No account yet? <a href="#register">Sign up</a></p></form>`}
function vRegister(){return`<div class="hero"><h1>Sign up</h1><p>Optional: an account lets you track your bookings under “My Bookings”.</p></div><form class="card" id="fReg" style="max-width:520px"><div class="row"><div><label for="rName">Full name</label><input id="rName" name="fullname" autocomplete="name" required></div><div><label for="rUser">Username</label><input id="rUser" name="username" autocomplete="username" required></div></div><div class="row"><div><label for="rMobile">Mobile number</label><input id="rMobile" name="mobile" placeholder="09XXXXXXXXX" inputmode="tel" autocomplete="tel" required></div><div><label for="rEmail">Email</label><input id="rEmail" name="email" type="email" autocomplete="email" required></div></div><div class="row"><div><label for="rPass">Password (6+ characters)</label><input id="rPass" name="pass" type="password" autocomplete="new-password" required></div><div><label for="rPass2">Confirm password</label><input id="rPass2" name="pass2" type="password" autocomplete="new-password" required></div></div><div class="err" id="eReg"></div><button>Create account</button><p class="meta">Already have an account? <a href="#login">Log in</a></p></form>`}
function vReceipt(){const b=receipt,m=movieMap().get(b.movieId);
 return`<div class="modal" role="dialog" aria-modal="true" aria-label="Booking received"><div class="card ticket" style="max-width:520px"><div><h2>Booking received!</h2><h3>${esc(m?m.title:"")}</h3><div class="meta">${esc(b.date)} · ${esc(b.time)} · Seats ${b.seats.map(esc).join(", ")}</div>${snackText(b)?`<div class="meta">Snacks: ${esc(snackText(b))}</div>`:""}<div class="meta">${esc(b.name)} · ${esc(b.contact)} · ${esc(b.pay)}</div><p style="margin:.6rem 0 0">Total <b>${peso(b.total)}</b></p><p>Reference: <b style="font-family:var(--f1);font-size:1.8rem;letter-spacing:.08em;color:var(--acc)">${esc(b.ref)}</b></p><p class="meta">Status: <b>Waiting for staff to accept</b>. Your seats are held. ${me()?"See the status under “My Bookings”.":"Save this reference and show it at the counter."} Accepted bookings are final.</p><button class="gold" data-act="doneReceipt">Done</button></div></div></div>`}
/* ===== Booking modal ===== */
let bk=null;const maxDate=()=>ymd(new Date(Date.now()+14*864e5));
function openBooking(mid,edit){ const m=movieMap().get(mid);selected.clear();const b=edit&&db.bookings.find(x=>x.id===edit);
 if(b)b.seats.forEach(s=>selected.add(s));
 const t=new Date();bk={mid,edit:b?b.id:null,date:b?b.date:ymd(t),time:b?b.time:(m.times.find(x=>!passed(ymd(t),x))||m.times[0]),pay:b?b.pay:"Pay at counter",contact:b?b.contact:(me()?.mobile||""),name:b?b.name:(me()?.name||""),cat:b?b.cat:"regular",snacks:Object.fromEntries((b?.snacks||[]).map(x=>[x.id,x.qty])),err:""};render()}
/* Items in this booking; when modifying, its own snacks count as still available */
const snackLeft=s=>s.stock+(db.bookings.find(b=>b.id===bk.edit)?.snacks?.find(x=>x.id===s.id)?.qty||0);
const picked=()=>db.snacks.filter(s=>bk.snacks[s.id]>0).map(s=>({id:s.id,name:s.name,price:s.price,qty:bk.snacks[s.id]}));
const vSnacks=()=>db.snacks.length?`<h3 style="margin-top:1rem">Add snacks (optional)</h3>${db.snacks.map(s=>{const q=bk.snacks[s.id]||0,left=snackLeft(s),max=Math.min(10,left);
 return`<div class="snack"><span><b>${esc(s.name)}</b> <span class="meta">${peso(s.price)} · ${left?`${left} available`:"Sold out"}</span></span><span class="qty"><button class="alt sm" data-act="snack" data-id="${s.id}" data-d="-1" ${q?"":"disabled"} aria-label="Remove one ${esc(s.name)}">−</button><b>${q}</b><button class="alt sm" data-act="snack" data-id="${s.id}" data-d="1" ${q<max?"":"disabled"} aria-label="Add one ${esc(s.name)}">+</button></span></div>`}).join("")}`:"";
function vModal(){const m=movieMap().get(bk.mid),tk=taken(bk.mid,bk.date,bk.time,bk.edit);const n=selected.size,total=n*m.price*(1-DISC[bk.cat])+snackTotal({snacks:picked()});
 const max=maxDate();
 return`<div class="modal" role="dialog" aria-modal="true" aria-label="Reserve seats"><div class="card"><h2>${bk.edit?"Modify":"Reserve"}: ${esc(m.title)}</h2>
<div class="row"><div><label for="bDate">Date</label><input type="date" id="bDate" value="${bk.date}" min="${ymd(new Date())}" max="${max}"></div><div><label>Showtime</label><select id="bTime">${m.times.map(t=>`<option ${t===bk.time?"selected":""} ${passed(bk.date,t)?"disabled":""}>${esc(t)}</option>`).join("")}</select></div></div>
<div class="screen"></div><div class="meta" style="text-align:center">SCREEN</div>
<div class="seats">${ROWS.map(r=>`<div class="srow"><i>${r}</i>${Array.from({length:COLS},(_,i)=>{const id=r+(i+1);return`${i===COLS/2?'<span class="aisle"></span>':""}<button class="seat ${selected.has(id)?"sel":""} ${tk.has(id)?"tk":""}" data-act="seat" data-id="${id}" ${tk.has(id)?"disabled":""} aria-label="Seat ${id}" aria-pressed="${selected.has(id)}">${i+1}</button>`}).join("")}</div>`).join("")}</div>
<div class="legend"><span>▢ Free</span><span style="color:var(--acc2)">■ Yours</span><span>▪ Taken</span><span>${COLS*ROWS.length-tk.size} left</span></div>
<div class="meta" style="margin:.6rem 0"><b>Available seats</b>${ROWS.map(r=>{const f=passed(bk.date,bk.time)?[]:freeSeats(bk.mid,bk.date,bk.time,bk.edit).filter(s=>s[0]===r);return`<div>Row ${r}: ${f.join(", ")||"none"}</div>`}).join("")}</div>
<div class="row"><div><label>Full name</label><input id="bName" value="${esc(bk.name)}" autocomplete="name"></div><div><label>Category (Senior/PWD: 20% off)</label><select id="bCat">${[["regular","Regular"],["senior","Senior citizen"],["pwd","Person with disability"]].map(([k,v])=>`<option value="${k}" ${k===bk.cat?"selected":""}>${v}</option>`).join("")}</select></div></div>
<div class="row"><div><label>Mobile number</label><input id="bContact" value="${esc(bk.contact)}" placeholder="09XXXXXXXXX" inputmode="tel"></div><div><label>Payment</label><select id="bPay">${["Pay at counter","GCash","Credit/Debit card"].map(p=>`<option ${p===bk.pay?"selected":""}>${p}</option>`).join("")}</select></div></div>
${vSnacks()}
<p><b>${n} seat${n===1?"":"s"}</b> ${[...selected].sort().map(esc).join(", ")} · Total <b>${peso(total)}</b> ${DISC[bk.cat]?`<span class="pill">20% ${bk.cat.toUpperCase()} discount on tickets</span>`:""}</p>
<div class="err">${esc(bk.err)}</div>
<button class="gold" data-act="confirm">${bk.edit?"Save changes":"Confirm reservation"}</button> ${me()?`<button class="alt" data-act="wait">Join waitlist</button> `:""}<button class="alt" data-act="close">Close</button>${me()?"":`<p class="meta">Log in or sign up to join the waitlist.</p>`}</div></div>`}
function confirmBooking(){const m=movieMap().get(bk.mid);bk.err="";
 if(!selected.size)bk.err="Select at least one seat.";
 else if(bk.name.trim().length<2)bk.err="Enter your full name.";
 else if(!/^(09|\+639)\d{9}$/.test(bk.contact.replace(/[\s-]/g,"")))bk.err="Enter a valid PH mobile number (09XXXXXXXXX).";
 else if(!bk.date||bk.date<ymd(new Date())||bk.date>maxDate())bk.err="Pick a date from today up to 14 days ahead.";
 else if(passed(bk.date,bk.time))bk.err="That showtime has already started.";
 else{const t=taken(bk.mid,bk.date,bk.time,bk.edit);if([...selected].some(s=>t.has(s)))bk.err="Someone just took one of those seats.";
  else if(Object.entries(bk.snacks).some(([i,q])=>{const s=db.snacks.find(s=>s.id===+i);return q>0&&(!s||q>snackLeft(s))})){bk.snacks={};bk.err="Some snacks just sold out. Please pick your snacks again."}}
 if(bk.err)return render();
 const seats=[...selected].sort(),snacks=picked(),total=seats.length*m.price*(1-DISC[bk.cat])+snackTotal({snacks}),contact=norm(bk.contact);
 if(bk.edit){const b=db.bookings.find(x=>x.id===bk.edit);moveStock(b.snacks,1);moveStock(snacks,-1);Object.assign(b,{snacks,date:bk.date,time:bk.time,seats,total,pay:bk.pay,contact,name:bk.name.trim(),cat:bk.cat});log(`${b.ref} updated`);toast("Booking updated.")}
 else{const id=db.seq++;const ref="CQ-"+id.toString(36).toUpperCase().padStart(4,"0")+Math.random().toString(36).slice(2,4).toUpperCase();
  moveStock(snacks,-1);db.bookings.push({id,ref,snacks,movieId:bk.mid,date:bk.date,time:bk.time,seats,total,pay:bk.pay,contact,name:bk.name.trim(),cat:bk.cat,status:"pending",userId:owner(),ts:Date.now()});log(`${ref} booked`);toast(`Sent to staff! Reference ${ref}`);receipt=db.bookings.at(-1)}
 save();bk=null;selected.clear();render()}

document.addEventListener("click",async e=>{const el=e.target.closest("[data-act]");if(!el)return;const a=el.dataset.act,id=+el.dataset.id||el.dataset.id;
 if(a==="confirm"||a==="wait"||a==="book")sync();   /* work on the latest shared data */
 if(a==="book")return openBooking(id);
 if(a==="logout"){Auth.logout();bk=null;receipt=null;pendingBook=null;history.replaceState(null,"","#movies");return render()}
 if(a==="doneReceipt"){receipt=null;return render()}
 if(a==="close"){bk=null;selected.clear();return render()}
 if(a==="seat"){selected.has(id)?selected.delete(id):selected.size<8?selected.add(id):toast("Maximum 8 seats per booking.");return render()}
 if(a==="snack"){bk.snacks[id]=Math.max(0,(bk.snacks[id]||0)+ +el.dataset.d);return render()}
 if(a==="confirm")return confirmBooking();
 if(a==="wait"){const key=`${bk.mid}|${bk.date}|${bk.time}`,ct=norm(bk.contact);
  if(bk.name.trim().length<2||!/^09\d{9}$/.test(ct)){bk.err="Enter your name and a valid mobile number first.";return render()}
  if(passed(bk.date,bk.time)){bk.err="That showtime has already started.";return render()}
  if(db.waitlist.some(w=>w.contact===ct&&w.key===key)){bk.err="You’re already on this waitlist.";return render()}
  db.waitlist.push({name:bk.name.trim(),contact:ct,cat:bk.cat,key,pri:bk.cat==="regular"?0:1,uid:owner(),ts:Date.now()});save();log(`${bk.name} joined waitlist`);toast("You’re on the waitlist. Watch “My Bookings” for updates.");return}
});
document.addEventListener("change",e=>{if(!bk)return;
 if(e.target.id==="bDate"){bk.date=e.target.value||bk.date;const m=movieMap().get(bk.mid);bk.time=m.times.find(t=>!passed(bk.date,t))||bk.time;selected.clear();setTimeout(render)}   /* wait: the date box is still moving between month/day/year */
 if(e.target.id==="bTime"){bk.time=e.target.value;selected.clear();render()}
 if(e.target.id==="bPay")bk.pay=e.target.value;if(e.target.id==="bCat"){bk.cat=e.target.value;render()}});
document.addEventListener("input",e=>{if(bk&&e.target.id==="bContact")bk.contact=e.target.value;if(bk&&e.target.id==="bName")bk.name=e.target.value});
document.addEventListener("submit",async e=>{e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f));
 const fid=f.getAttribute("id");
 const done=()=>{const p=pendingBook;pendingBook=null;bk=null;history.replaceState(null,"","#movies");render();if(p)openBooking(p)};
 if(fid==="fLogin"){sync();const r=await Auth.login(d.u.trim(),d.p);if(r)return $("#eLogin").textContent=r;
  if(!me()){Auth.logout();return $("#eLogin").textContent="Invalid username or password."}done()}
 if(fid==="fReg"){sync();const er=await Auth.register({name:d.fullname,username:d.username.trim(),mobile:d.mobile,email:d.email.trim(),pass:d.pass,pass2:d.pass2});
  if(er.length)return $("#eReg").innerHTML=er.map(x=>`<div>${esc(x)}</div>`).join("");done()}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&(bk||receipt)){bk=null;receipt=null;selected.clear();render()}});
window.addEventListener("hashchange",()=>{bk=null;render()});
(async()=>{load();await seedAdmin();render()})();
