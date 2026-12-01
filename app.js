import { firebaseConfig } from "./firebase-config.js";

// ---------- Catalogue (NCISM BAMS curriculum) ----------
const YEARS = {
  "1st Prof": ["Padartha Vigyan", "Sanskrit", "Kriya Sharir", "Rachana Sharir", "Samhita Adhyayan I", "Ayurveda Itihas"],
  "2nd Prof": ["Dravyaguna Vigyan", "Rasashastra & Bhaishajya Kalpana", "Roga Nidan & Vikriti Vigyan", "Samhita Adhyayan II (Charak Purvardha)"],
  "3rd Prof": ["Agad Tantra", "Swasthavritta & Yoga", "Prasuti Tantra & Stri Roga", "Kaumarbhritya", "Samhita Adhyayan III (Charak Uttarardha)"],
  "Final Prof": ["Kayachikitsa", "Panchakarma", "Shalya Tantra", "Shalakya Tantra", "Research Methodology"],
  "AIAPGET / PG": ["MCQ books", "Notes & guides", "Other"],
  "Other": ["Reference / Modern", "Dictionary", "Other"],
};
const CONDITIONS = ["Like new", "Good", "Fair (marked/highlighted)", "Old but usable"];

// ---------- Helpers ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rupee = n => "₹" + Number(n || 0).toLocaleString("en-IN");
const ago = t => { const d = (Date.now() - t) / 864e5; return d < 1 ? "today" : d < 2 ? "yesterday" : d < 30 ? `${Math.floor(d)} days ago` : new Date(t).toLocaleDateString("en-IN"); };
const opts = (sel, list, first) => { sel.innerHTML = (first ? `<option value="">${first}</option>` : "") + list.map(v => `<option>${esc(v)}</option>`).join(""); };

async function compress(file, max = 900, q = 0.6) {
  const img = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement("canvas"), { width: Math.round(img.width * s), height: Math.round(img.height * s) });
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  let out = c.toDataURL("image/jpeg", q);
  while (out.length > 280_000 && q > 0.3) { q -= 0.1; out = c.toDataURL("image/jpeg", q); }
  return out;
}

// ---------- Backend: Firebase, or local demo ----------
const live = firebaseConfig && firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("PASTE");
let api;

if (live) {
  const V = "10.12.2";
  const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
  const A = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`);
  const F = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
  const app = initializeApp(firebaseConfig);
  const auth = A.getAuth(app), db = F.getFirestore(app);
  api = {
    onUser: cb => A.onAuthStateChanged(auth, cb),
    signIn: () => A.signInWithPopup(auth, new A.GoogleAuthProvider()),
    signOut: () => A.signOut(auth),
    user: () => auth.currentUser,
    async list() {
      const snap = await F.getDocs(F.query(F.collection(db, "listings"), F.orderBy("createdAt", "desc"), F.limit(500)));
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    },
    async photos(id) { const d = await F.getDoc(F.doc(db, "photos", id)); return d.exists() ? d.data().images : []; },
    async contact(id) { const d = await F.getDoc(F.doc(db, "contacts", id)); return d.exists() ? d.data().phone : null; },
    async create(data, images, phone) {
      const ref = F.doc(F.collection(db, "listings"));
      const b = F.writeBatch(db);
      b.set(ref, { ...data, createdAt: Date.now() });
      b.set(F.doc(db, "photos", ref.id), { owner: data.owner, images });
      b.set(F.doc(db, "contacts", ref.id), { owner: data.owner, phone });
      await b.commit();
    },
    setStatus: (id, status) => F.updateDoc(F.doc(db, "listings", id), { status }),
    async remove(id) {
      const b = F.writeBatch(db);
      ["listings", "photos", "contacts"].forEach(c => b.delete(F.doc(db, c, id)));
      await b.commit();
    },
  };
} else {
  $("#demoBanner").hidden = false;
  const KEY = "bamsbooks-demo";
  const load = () => JSON.parse(localStorage.getItem(KEY) || "null") || seed();
  const save = s => localStorage.setItem(KEY, JSON.stringify(s));
  function seed() {
    const now = Date.now(), u = "demo-senior";
    const L = (id, title, author, year, subject, price, mrp, condition, city, college, days) =>
      ({ id, title, author, publisher: "Chaukhambha", year, subject, price, mrp, condition, city, college, edition: "", notes: "", owner: u, ownerName: "Senior", status: "active", thumb: "", createdAt: now - days * 864e5 });
    const s = { user: null, listings: [
      L("d1", "Dravyaguna Vijnana Vol 2", "P.V. Sharma", "2nd Prof", "Dravyaguna Vigyan", 350, 600, "Good", "Pune", "Tilak Ayurved Mahavidyalaya", 1),
      L("d2", "Charaka Samhita (Purvardha)", "Kashinath Shastri", "2nd Prof", "Samhita Adhyayan II (Charak Purvardha)", 450, 900, "Fair (marked/highlighted)", "Pune", "Tilak Ayurved Mahavidyalaya", 3),
      L("d3", "Padartha Vigyan", "Yogesh Chandra Mishra", "1st Prof", "Padartha Vigyan", 200, 395, "Like new", "Goa", "Gomantak Ayurveda Mahavidyalaya", 2),
      L("d4", "Kayachikitsa Vol 1", "Ajay Kumar Sharma", "Final Prof", "Kayachikitsa", 500, 850, "Good", "Bengaluru", "", 6),
    ], photos: {}, contacts: { d1: "9000000001", d2: "9000000001", d3: "9000000001", d4: "9000000001" } };
    save(s); return s;
  }
  let subs = [];
  api = {
    onUser: cb => { subs.push(cb); cb(load().user); },
    signIn: async () => { const s = load(); s.user = { uid: "demo-me", displayName: "You (demo)" }; save(s); subs.forEach(f => f(s.user)); },
    signOut: async () => { const s = load(); s.user = null; save(s); subs.forEach(f => f(null)); },
    user: () => load().user,
    list: async () => [...load().listings].sort((a, b) => b.createdAt - a.createdAt),
    photos: async id => load().photos[id] || [],
    contact: async id => load().contacts[id] || null,
    create: async (data, images, phone) => { const s = load(); const id = "l" + Date.now(); s.listings.push({ id, ...data, createdAt: Date.now() }); s.photos[id] = images; s.contacts[id] = phone; save(s); },
    setStatus: async (id, status) => { const s = load(); s.listings.find(l => l.id === id).status = status; save(s); },
    remove: async id => { const s = load(); s.listings = s.listings.filter(l => l.id !== id); delete s.photos[id]; delete s.contacts[id]; save(s); },
  };
}

// ---------- State & views ----------
let all = [], me = null, pending = [];

function show(view) {
  if ((view === "sell" || view === "mine") && !me) { api.signIn().then(() => show(view)).catch(() => {}); return; }
  $$(".view").forEach(v => (v.hidden = v.id !== "view-" + view));
  if (view === "mine") renderMine();
  scrollTo(0, 0);
}
document.addEventListener("click", e => { const n = e.target.closest("[data-nav]"); if (n) { e.preventDefault(); show(n.dataset.nav); } });

api.onUser(u => {
  me = u;
  $("#authBtn").textContent = u ? "Sign out" : "Sign in";
  $$("[data-auth]").forEach(b => (b.hidden = !u));
});
$("#authBtn").onclick = () => (me ? api.signOut() : api.signIn());

// filters
opts($("#fYear"), Object.keys(YEARS), "All years");
opts($("#fCondition"), CONDITIONS, "Any condition");
const syncSubjects = () => opts($("#fSubject"), $("#fYear").value ? YEARS[$("#fYear").value] : [...new Set(Object.values(YEARS).flat())], "All subjects");
syncSubjects();
$("#fYear").onchange = () => { syncSubjects(); render(); };
["q", "fSubject", "fCondition", "fCity", "fSort"].forEach(id => ($("#" + id).oninput = render));

function card(l) {
  const off = l.mrp > l.price ? `<span class="mrp">${rupee(l.mrp)}</span>` : "";
  return `<article class="card" data-id="${l.id}">
    ${l.thumb ? `<img src="${l.thumb}" alt="${esc(l.title)}" loading="lazy">` : `<div class="ph">📗</div>`}
    <div class="b"><h3>${esc(l.title)}</h3><div class="muted small">${esc(l.author)}</div>
    <div><span class="price">${rupee(l.price)}</span>${off}</div>
    <span class="tag">${esc(l.year)}</span><span class="tag">${esc(l.condition)}</span>
    <div class="muted small">${esc(l.city)} · ${ago(l.createdAt)}</div></div></article>`;
}

function render() {
  const q = $("#q").value.trim().toLowerCase(), y = $("#fYear").value, s = $("#fSubject").value, c = $("#fCondition").value, city = $("#fCity").value.trim().toLowerCase();
  let r = all.filter(l => l.status === "active"
    && (!q || [l.title, l.author, l.subject, l.publisher].join(" ").toLowerCase().includes(q))
    && (!y || l.year === y) && (!s || l.subject === s) && (!c || l.condition === c)
    && (!city || [l.city, l.college].join(" ").toLowerCase().includes(city)));
  const so = $("#fSort").value;
  if (so === "low") r.sort((a, b) => a.price - b.price); else if (so === "high") r.sort((a, b) => b.price - a.price);
  $("#grid").innerHTML = r.map(card).join("");
  $("#count").textContent = r.length ? `${r.length} book${r.length > 1 ? "s" : ""} available` : "";
  $("#empty").hidden = !!r.length;
}
$("#grid").onclick = e => { const c = e.target.closest(".card"); if (c) openDetail(c.dataset.id); };

async function openDetail(id) {
  const l = all.find(x => x.id === id); if (!l) return;
  const body = $("#detailBody");
  body.innerHTML = `<h2>${esc(l.title)}</h2><div class="gallery" id="gal">${l.thumb ? `<img src="${l.thumb}">` : ""}</div>
    <p><span class="price">${rupee(l.price)}</span>${l.mrp > l.price ? `<span class="mrp">${rupee(l.mrp)}</span>` : ""}</p>
    <dl class="dl"><dt>Author</dt><dd>${esc(l.author)}</dd>
    ${l.publisher ? `<dt>Publisher</dt><dd>${esc(l.publisher)}</dd>` : ""}${l.edition ? `<dt>Edition</dt><dd>${esc(l.edition)}</dd>` : ""}
    <dt>Year</dt><dd>${esc(l.year)} · ${esc(l.subject)}</dd><dt>Condition</dt><dd>${esc(l.condition)}</dd>
    <dt>Where</dt><dd>${esc(l.city)}${l.college ? " · " + esc(l.college) : ""}</dd><dt>Listed</dt><dd>${ago(l.createdAt)}</dd></dl>
    ${l.notes ? `<p>${esc(l.notes)}</p>` : ""}<div class="actions" id="act"></div>`;
  $("#detail").showModal();
  api.photos(id).then(ims => { if (ims?.length) $("#gal").innerHTML = ims.map(s => `<img src="${s}" alt="">`).join(""); });
  const act = $("#act");
  if (!me) { act.innerHTML = `<button class="btn" id="si">Sign in to contact seller</button>`; $("#si").onclick = async () => { await api.signIn(); openDetail(id); }; return; }
  const phone = await api.contact(id);
  if (!phone) { act.innerHTML = `<span class="muted">Contact unavailable.</span>`; return; }
  const msg = encodeURIComponent(`Hi, I saw your book "${l.title}" (${rupee(l.price)}) on BAMS Books. Is it still available?`);
  act.innerHTML = `<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/91${phone}?text=${msg}">Chat on WhatsApp</a>
    <a class="btn ghost" href="tel:+91${phone}">Call</a>`;
}

// ---------- Sell ----------
const f = $("#sellForm");
opts(f.year, Object.keys(YEARS)); opts(f.condition, CONDITIONS);
const syncFormSubjects = () => opts(f.subject, YEARS[f.year.value]);
syncFormSubjects(); f.year.onchange = syncFormSubjects;

$("#photos").onchange = async e => {
  const files = [...e.target.files].slice(0, 3);
  $("#previews").innerHTML = "<span class='muted'>Processing…</span>";
  pending = await Promise.all(files.map(fl => compress(fl)));
  $("#previews").innerHTML = pending.map(s => `<img src="${s}">`).join("");
};

f.onsubmit = async e => {
  e.preventDefault();
  const err = m => { $("#formError").textContent = m; $("#formError").hidden = false; };
  $("#formError").hidden = true;
  const v = Object.fromEntries(new FormData(f));
  const phone = (v.phone || "").replace(/\D/g, "").slice(-10);
  if (!v.title.trim() || !v.author.trim() || !v.city.trim()) return err("Please fill title, author and city.");
  if (!(+v.price >= 0) || v.price === "") return err("Please add a price.");
  if (!/^[6-9]\d{9}$/.test(phone)) return err("Enter a valid 10-digit Indian mobile number.");
  if (!pending.length) return err("Add at least one photo of the actual book.");
  const btn = $("#submitBtn"); btn.disabled = true; btn.textContent = "Publishing…";
  try {
    const thumb = await (await fetch(pending[0])).blob().then(b => compress(new File([b], "t.jpg"), 360, 0.6));
    await api.create({
      title: v.title.trim(), author: v.author.trim(), publisher: v.publisher.trim(), edition: v.edition.trim(),
      year: v.year, subject: v.subject, condition: v.condition, price: +v.price, mrp: +v.mrp || 0,
      city: v.city.trim(), college: v.college.trim(), notes: v.notes.trim(),
      owner: me.uid, ownerName: me.displayName || "", status: "active", thumb,
    }, pending, phone);
    f.reset(); pending = []; $("#previews").innerHTML = ""; syncFormSubjects();
    await refresh(); show("mine");
  } catch (x) { console.error(x); err("Couldn't publish. Check your connection and try again."); }
  finally { btn.disabled = false; btn.textContent = "Publish listing"; }
};

// ---------- Mine ----------
function renderMine() {
  const mine = all.filter(l => me && l.owner === me.uid);
  $("#mine").innerHTML = mine.length ? mine.map(l => `<div class="item">
      ${l.thumb ? `<img src="${l.thumb}">` : `<div class="ph">📗</div>`}
      <div class="grow"><b>${esc(l.title)}</b><div class="muted small">${rupee(l.price)} · ${ago(l.createdAt)}</div>
      ${l.status === "sold" ? `<span class="tag sold">Sold</span>` : `<span class="tag">Active</span>`}</div>
      <button class="btn ghost" data-act="toggle" data-id="${l.id}">${l.status === "sold" ? "Relist" : "Mark sold"}</button>
      <button class="link" data-act="del" data-id="${l.id}">Delete</button></div>`).join("")
    : `<p class="empty">You haven't listed any books yet. <button class="link" data-nav="sell">Sell one</button></p>`;
}
$("#mine").onclick = async e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const l = all.find(x => x.id === b.dataset.id);
  if (b.dataset.act === "toggle") await api.setStatus(l.id, l.status === "sold" ? "active" : "sold");
  if (b.dataset.act === "del" && confirm("Delete this listing?")) await api.remove(l.id);
  await refresh(); renderMine();
};

async function refresh() {
  try { all = await api.list(); } catch (e) { console.error(e); all = []; }
  render();
}
refresh();
