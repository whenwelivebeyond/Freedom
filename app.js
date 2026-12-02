import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore, collection, getDocs, addDoc, updateDoc, deleteDoc, doc } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

(function(){
"use strict";

var firebaseConfig = {
  apiKey: "AIzaSyDcebyA2CoyHynRbFgmfrTvPa2yHYsmtWQ",
  authDomain: "freedom2027.firebaseapp.com",
  projectId: "freedom2027",
  storageBucket: "freedom2027.firebasestorage.app",
  messagingSenderId: "539779456768",
  appId: "1:539779456768:web:f5e98b2555ca6ee6e7dde5",
  measurementId: "G-YS3XHP8ENT"
};
var firebaseApp = initializeApp(firebaseConfig);
var auth = getAuth(firebaseApp);
var db = getFirestore(firebaseApp);
var googleProvider = new GoogleAuthProvider();

var STATUSES = ["Contacted once","Contacted twice","In discussion","Converted","Rejected"];
var SCLASS = {"Contacted once":"s-open","Contacted twice":"s-ready","In discussion":"s-pitch","Converted":"s-conv","Rejected":"s-done"};
function sclass(st){ return SCLASS[st] || "s-open"; }

var ICON = {
  globe:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.4 3.4 8.5S14.3 18.1 12 20.5c-2.3-2.4-3.4-5.4-3.4-8.5S9.7 5.9 12 3.5z"/></svg>',
  mail:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>',
  instagram:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/></svg>',
  phone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.6 3.5h3l1.5 3.8-2 1.2a12 12 0 0 0 5.4 5.4l1.2-2 3.8 1.5v3a1.6 1.6 0 0 1-1.7 1.6A15.6 15.6 0 0 1 5 6.2 1.6 1.6 0 0 1 6.6 3.5z"/></svg>',
  wa:'<svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M12 2.2A9.7 9.7 0 0 0 3.6 16.8L2.2 21.8l5.2-1.4A9.7 9.7 0 1 0 12 2.2zm0 1.8a7.9 7.9 0 1 1-4 14.7l-.4-.2-3 .8.8-2.9-.2-.4A7.9 7.9 0 0 1 12 4zm-3.1 3.6c-.2 0-.5 0-.7.1-.3.1-1.1.6-1.1 1.9s.9 2.6 1 2.8c.1.2 1.8 3 4.5 4 .6.3 1.1.4 1.5.5.6.2 1.2.2 1.6.1.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2-.1-.1-.3-.2-.6-.3l-1.5-.8c-.2-.1-.4-.1-.6.1l-.6.8c-.1.2-.3.2-.5.1-.3-.1-1.1-.4-2.1-1.3-.8-.7-1.3-1.5-1.4-1.8-.1-.2 0-.4.1-.5l.4-.5c.1-.2.2-.3.2-.5s0-.3-.1-.4l-.7-1.6c-.2-.4-.4-.4-.6-.4h-.1z"/></svg>'
};

var state = { page:"add", clients:[], filter:"All", search:"", editingId:null, pitchId:null, pitchStatusFilter:"All", pitchCountryFilter:"All", pitchRegionFilter:"All", msgTouched:false, draft:null, confirmId:null, fresh:true };
/* =========================================================================
   DATA LAYER — Firestore stores the client records in the cloud.

   A client record looks like this. Keep these exact field names:
     {
       id:         "abc123",              // string, assigned by the store
       companyName:"Acme Builders",       // company name
       contactName:"Ravi Kumar",          // contact name, optional
       number:     "+91 9876543210",
       email:      "hello@example.com",
       country:    "India",
       region:     "Karnataka",
       website:    "https://...",         // their existing site, may be ""
       instagram:  "https://instagram.com/...",
       status:     "Contacted once",
       createdAt:  1760000000000          // epoch milliseconds, used for sorting
     }

   ========================================================================= */

var FIELDS = ["companyName","contactName","number","email","country","region","website","instagram","status","createdAt"];
var clientsCollection = collection(db, "clients");
var Store = {
  list: async function(){
    var snap = await getDocs(clientsCollection);
    return snap.docs.map(function(item){ return Object.assign({id:item.id}, item.data()); });
  },
  create: async function(rec){
    var payload = Object.assign({}, rec); delete payload.id;
    var created = await addDoc(clientsCollection, payload);
    return Object.assign({id:created.id}, payload);
  },
  update: async function(id, patch){ return await updateDoc(doc(db, "clients", id), patch); },
  remove: async function(id){ return await deleteDoc(doc(db, "clients", id)); }
};

/* ---- What the rest of the app calls ---- */

function setNote(msg){ el("storeNote").textContent = msg || ""; }

async function refresh(){
  try{
    var rows = await Store.list();
    state.clients = Array.isArray(rows) ? rows : [];
    sortClients();
    setNote("Saved to Firebase");
    renderAll();
  }catch(e){
    setNote("Can\u2019t reach the database");
    toast("Couldn\u2019t load clients \u2014 check Firebase access");
  }
}

function sortClients(){ state.clients.sort(function(a,b){ return (b.createdAt||0) - (a.createdAt||0); }); }

async function createClient(data){
  data.createdAt = Date.now();
  if (!data.status) data.status = "Contacted once";
  try { await Store.create(data); }
  finally { await refresh(); }
}

async function patchClient(id, patch){
  var c = byId(id);
  if (c){ Object.keys(patch).forEach(function(k){ c[k] = patch[k]; }); renderAll(); }
  try { await Store.update(id, patch); }
  finally { await refresh(); }
}

async function removeClient(id){
  state.clients = state.clients.filter(function(c){ return c.id !== id; });
  renderAll();
  try { await Store.remove(id); }
  finally { await refresh(); }
}

/* ---------------- helpers ---------------- */

function byId(id){ for (var i=0;i<state.clients.length;i++) if (state.clients[i].id===id) return state.clients[i]; return null; }
function companyOf(c){ return c.companyName || c.name || ""; }
function contactOf(c){ return c.contactName || c.homestay || ""; }
function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
function el(id){ return document.getElementById(id); }

var toastTimer;
function toast(msg){
  var t = el("toast"); t.textContent = msg; t.classList.add("is-on");
  clearTimeout(toastTimer); toastTimer = setTimeout(function(){ t.classList.remove("is-on"); }, 2400);
}
function tidyUrl(u){ u = (u||"").trim(); if (!u) return ""; if (!/^https?:\/\//i.test(u)) u = "https://" + u; return u; }
function tidyInstagram(u){
  u = (u||"").trim(); if (!u) return "";
  if (u.charAt(0) === "@") u = u.slice(1);
  if (!/^https?:\/\//i.test(u)) u = "https://www.instagram.com/" + u.replace(/^\/+/,"");
  return u;
}
function gmailHref(email){ return "https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(email||""); }
function waDigits(raw){
  var value = String(raw||"").trim(), d = value.replace(/\D/g,"");
  if (/^00/.test(value)) d = d.slice(2);
  else if (!/^\+/.test(value) && d.length === 10) d = "91" + d; // legacy local Indian records
  return d;
}
function phoneParts(raw){
  var value=String(raw||"").trim(), match=value.match(/^(\+\d{1,4})\s+(.+)$/);
  if (match) return {code:match[1],local:match[2]};
  if (/^\+\d{7,15}$/.test(value)) return {code:"",local:value};
  return {code:"+91",local:value};
}
function fullPhone(code, local){
  var c = String(code||"").trim(), n = String(local||"").trim();
  if (/^\+/.test(n)) return "+" + n.replace(/\D/g,"");
  if (/^00/.test(n)) return "+" + n.replace(/\D/g,"").slice(2);
  var digits = c.replace(/\D/g,"");
  return "+" + digits + " " + n;
}
function validPhoneInput(code, local){
  var value = String(local||"").trim();
  if (/^\+|^00/.test(value)){ var intlDigits=value.replace(/\D/g,""); if (/^00/.test(value)) intlDigits=intlDigits.slice(2); return intlDigits.length>=7 && intlDigits.length<=15; }
  var c = String(code||"").replace(/\D/g,""), n = String(local||"").replace(/\D/g,"");
  return c.length >= 1 && c.length <= 4 && n.length >= 4 && c.length + n.length >= 7 && c.length + n.length <= 15;
}
function prettyNum(raw){
  var d = String(raw||"").replace(/\D/g,"");
  if (d.length === 10) return d.slice(0,5) + " " + d.slice(5);
  if (d.length === 12 && d.indexOf("91")===0) return "+91 " + d.slice(2,7) + " " + d.slice(7);
  return raw || "";
}

/* ---------------- navigation ---------------- */

Array.prototype.forEach.call(document.querySelectorAll(".tab"), function(t){
  t.addEventListener("click", function(){ go(t.dataset.page); });
});
function go(page){
  if (state.page === page) return;
  state.page = page;
  Array.prototype.forEach.call(document.querySelectorAll(".tab"), function(t){
    t.setAttribute("aria-selected", String(t.dataset.page === page));
  });
  Array.prototype.forEach.call(document.querySelectorAll(".page"), function(p){
    p.classList.remove("is-on");
  });
  if (page === "list"){ renderChips(); state.fresh = true; renderList(); }
  if (page === "pitch") renderPitch();
  el("page-" + page).classList.add("is-on");
  window.scrollTo(0,0);
}

/* ---------------- page 1 ---------------- */

el("saveBtn").addEventListener("click", async function(){
  var phone = el("i-num").value.trim(), code = el("i-code").value.trim();
  if (phone && !validPhoneInput(code, phone)){ toast("Check the country code and phone number"); return; }
  var btn = this; btn.disabled = true;
  try{
    await createClient({
      companyName:el("i-company").value.trim(),
      contactName:el("i-contact").value.trim(),
      number:phone ? fullPhone(code, phone) : "",
      email:el("i-email").value.trim(), country:el("i-country").value.trim(), region:el("i-region").value.trim(),
      website: tidyUrl(el("i-site").value),
      instagram: tidyInstagram(el("i-instagram").value),
      status:"Contacted once"
    });
    ["i-company","i-contact","i-num","i-email","i-country","i-region","i-site","i-instagram"].forEach(function(i){ el(i).value=""; });
    el("i-code").value = "+91";
    el("i-company").focus();
    toast("Client saved");
  }catch(e){ toast("Couldn\u2019t save \u2014 " + (e && e.code ? e.code : "try again")); }
  btn.disabled = false;
});

el("clearBtn").addEventListener("click", function(){
  ["i-company","i-contact","i-num","i-email","i-country","i-region","i-site","i-instagram"].forEach(function(i){ el(i).value=""; });
  el("i-code").value = "+91";
  el("i-company").focus();
});

/* ---------------- page 2 ---------------- */

el("search").addEventListener("input", function(){ state.search = this.value.toLowerCase(); renderList(); });

function renderChips(){
  var counts = {All: state.clients.length};
  STATUSES.forEach(function(s){ counts[s] = 0; });
  state.clients.forEach(function(c){ if (counts[c.status] == null && c.status) counts[c.status] = 0; if (c.status) counts[c.status]++; });
  var all = ["All"].concat(STATUSES);
  Object.keys(counts).forEach(function(s){ if (s !== "All" && all.indexOf(s) < 0) all.push(s); });
  el("filterWrap").innerHTML = '<select id="statusFilter" aria-label="Filter by status">'
    + all.map(function(s){
        return '<option value="'+esc(s)+'"'+(state.filter===s?" selected":"")+'>'+esc(s)+' ('+counts[s]+')</option>';
      }).join("")
    + '</select>';
  el("statusFilter").addEventListener("change", function(){
    state.filter = this.value; renderList();
  });
}

function visibleClients(){
  return state.clients.filter(function(c){
    if (state.filter !== "All" && c.status !== state.filter) return false;
    if (!state.search) return true;
    return [companyOf(c),contactOf(c),c.number,c.email,c.country,c.region].join(" ").toLowerCase().indexOf(state.search) > -1;
  });
}

function renderList(){
  var w = el("listWrap"), rows = visibleClients(), fresh = state.fresh;
  state.fresh = false;
  if (!state.clients.length){
    w.innerHTML = '<div class="empty"><p>No clients yet</p><small>Add your first company to start tracking.</small><button class="btn primary" id="toAdd">Add a client</button></div>';
    el("toAdd").addEventListener("click", function(){ go("add"); });
    return;
  }
  if (!rows.length){
    w.innerHTML = '<div class="empty"><p>Nothing matches</p><small>Try a different search or status.</small></div>';
    return;
  }
  var body = rows.map(function(c, i){
    var currentStatus = c.status || "Contacted once";
    var statusChoices = STATUSES.slice(); if (statusChoices.indexOf(currentStatus) < 0) statusChoices.push(currentStatus);
    var opts = statusChoices.map(function(s){ return '<option value="'+esc(s)+'"'+(currentStatus===s?" selected":"")+'>'+esc(s)+'</option>'; }).join("");
    var mail = c.email ? '<a href="'+esc(gmailHref(c.email))+'" target="_blank" rel="noopener" title="Email '+esc(c.email)+'" aria-label="Email '+esc(c.email)+'">'+ICON.mail+'</a>' : '';
    var site = c.website ? '<a href="'+esc(tidyUrl(c.website))+'" target="_blank" rel="noopener" title="Website" aria-label="Website">'+ICON.globe+'</a>' : '';
    var instagram = c.instagram ? '<a href="'+esc(tidyInstagram(c.instagram))+'" target="_blank" rel="noopener" title="Instagram" aria-label="Instagram">'+ICON.instagram+'</a>' : '';
    var del = state.confirmId === c.id
      ? '<button class="btn danger" data-del="'+c.id+'">Confirm delete</button>'
      : '<button class="btn danger" data-ask="'+c.id+'">Delete</button>';
    var anim = fresh && i < 12 ? ' class="in" style="animation-delay:'+(i*0.035).toFixed(3)+'s"' : '';
    return '<tr'+anim+'>'
      + '<td class="t-client" data-label="Company"><span class="c-name">'+esc(companyOf(c)||"(No company name)")+'</span>'+(contactOf(c)?'<span class="c-sub client-contact">'+esc(contactOf(c))+'</span>':'')+'</td>'
      + '<td class="t-num num" data-label="Number">'+esc(prettyNum(c.number))+'</td>'
      + '<td class="t-links links" data-label="Links">'+mail+site+instagram+'</td>'
      + '<td class="t-status" data-label="Status"><select class="status-sel '+sclass(currentStatus)+'" data-st="'+c.id+'" aria-label="Status for '+esc(companyOf(c))+'">'+opts+'</select></td>'
      + '<td class="t-act act"><button class="linkish" data-edit="'+c.id+'">Edit</button>'+del+'</td>'
      + '</tr>';
  }).join("");

  w.innerHTML = '<div class="table-wrap"><table><thead><tr>'
    + '<th>Company / contact</th><th>Contact number</th><th>Links</th><th>Status</th><th></th>'
    + '</tr></thead><tbody>'+body+'</tbody></table></div>';

  Array.prototype.forEach.call(w.querySelectorAll("[data-st]"), function(s){
    s.addEventListener("change", async function(){
      s.className = "status-sel " + sclass(s.value) + " flash";
      try{ await patchClient(s.dataset.st, {status:s.value}); toast("Moved to \u201c"+s.value+"\u201d"); }
      catch(e){ toast("Couldn\u2019t update"); renderList(); }
    });
  });
  Array.prototype.forEach.call(w.querySelectorAll("[data-edit]"), function(b){
    b.addEventListener("click", function(){ openEdit(b.dataset.edit); });
  });
  Array.prototype.forEach.call(w.querySelectorAll("[data-ask]"), function(b){
    b.addEventListener("click", function(){ state.confirmId = b.dataset.ask; renderList(); });
  });
  Array.prototype.forEach.call(w.querySelectorAll("[data-del]"), function(b){
    b.addEventListener("click", async function(){
      state.confirmId = null;
      try{ await removeClient(b.dataset.del); toast("Client deleted"); }
      catch(e){ toast("Couldn\u2019t delete"); }
    });
  });
}

/* ---------------- edit ---------------- */

el("e-status").innerHTML = STATUSES.map(function(s){ return '<option>'+esc(s)+'</option>'; }).join("");

function openEdit(id){
  var c = byId(id); if (!c) return;
  state.editingId = id;
  el("e-company").value = companyOf(c); el("e-contact").value = contactOf(c);
  var phone = phoneParts(c.number);
  el("e-code").value = phone.code; el("e-num").value = phone.local;
  el("e-email").value = c.email||""; el("e-country").value = c.country||""; el("e-region").value = c.region||"";
  el("e-site").value = c.website||""; el("e-instagram").value = c.instagram||"";
  var editStatuses = STATUSES.slice(); if (c.status && editStatuses.indexOf(c.status)<0) editStatuses.push(c.status);
  el("e-status").innerHTML = editStatuses.map(function(st){ return '<option>'+esc(st)+'</option>'; }).join("");
  el("e-status").value = c.status||"Contacted once";
  el("editOverlay").classList.add("is-on");
  el("e-company").focus();
}
function closeEdit(){ el("editOverlay").classList.remove("is-on"); state.editingId = null; }
el("editCancel").addEventListener("click", closeEdit);
el("editOverlay").addEventListener("click", function(e){ if (e.target === this) closeEdit(); });
document.addEventListener("keydown", function(e){ if (e.key === "Escape") closeEdit(); });

el("editSave").addEventListener("click", async function(){
  var id = state.editingId; if (!id) return;
  var num = el("e-num").value.trim(), code = el("e-code").value.trim();
  if (num && !validPhoneInput(code, num)){ toast("Check the country code and phone number"); return; }
  this.disabled = true;
  try{
    await patchClient(id, {
      companyName:el("e-company").value.trim(), contactName:el("e-contact").value.trim(),
      number:num ? fullPhone(code, num) : "",
      email:el("e-email").value.trim(), country:el("e-country").value.trim(), region:el("e-region").value.trim(),
      website: tidyUrl(el("e-site").value),
      instagram: tidyInstagram(el("e-instagram").value),
      status: el("e-status").value
    });
    toast("Changes saved"); closeEdit();
  }catch(e){ toast("Couldn\u2019t save changes"); }
  this.disabled = false;
});

/* ---------------- page 3 ---------------- */

function pitchCandidates(){
  return state.clients.filter(function(c){
    if (state.pitchStatusFilter !== "All" && (c.status||"Contacted once") !== state.pitchStatusFilter) return false;
    if (state.pitchCountryFilter !== "All" && (c.country||"") !== state.pitchCountryFilter) return false;
    if (state.pitchRegionFilter !== "All" && (c.region||"") !== state.pitchRegionFilter) return false;
    return true;
  });
}
function optionList(values, selected, allLabel){
  var list = [{value:"All",label:allLabel}].concat(values.map(function(v){ return {value:v,label:v}; }));
  return list.map(function(o){ return '<option value="'+esc(o.value)+'"'+(selected===o.value?' selected':'')+'>'+esc(o.label)+'</option>'; }).join("");
}
function renderPitch(){
  var w = el("pitchWrap"), countries = [], regions = [], statuses = STATUSES.slice();
  state.clients.forEach(function(c){
    if (c.country && countries.indexOf(c.country)<0) countries.push(c.country);
    if (c.region && (state.pitchCountryFilter==="All" || c.country===state.pitchCountryFilter) && regions.indexOf(c.region)<0) regions.push(c.region);
    if (c.status && statuses.indexOf(c.status)<0) statuses.push(c.status);
  });
  countries.sort(); regions.sort();
  if (state.pitchRegionFilter!=="All" && regions.indexOf(state.pitchRegionFilter)<0) state.pitchRegionFilter="All";
  if (state.pitchStatusFilter!=="All" && statuses.indexOf(state.pitchStatusFilter)<0) state.pitchStatusFilter="All";
  var candidates = pitchCandidates();
  var c = state.pitchId ? byId(state.pitchId) : null;
  if (c && candidates.indexOf(c)<0){ c=null; state.pitchId=null; }

  w.innerHTML = '<div class="card pitch-filter-card"><div class="pitch-filters">'
    + '<div class="field"><label for="pitchStatusFilter">Status</label><select id="pitchStatusFilter">'+optionList(statuses,state.pitchStatusFilter,"All statuses")+'</select></div>'
    + '<div class="field"><label for="pitchCountryFilter">Country</label><select id="pitchCountryFilter">'+optionList(countries,state.pitchCountryFilter,"All countries")+'</select></div>'
    + '<div class="field"><label for="pitchRegionFilter">State</label><select id="pitchRegionFilter">'+optionList(regions,state.pitchRegionFilter,"All states")+'</select></div>'
    + '</div></div>'
    + (candidates.length ? '<div class="card step"><h2>Find a client</h2><div class="two">'
      + comboHTML("num","Contact number","Type a number",c?prettyNum(c.number):"")
      + comboHTML("company","Company","Type a company name",c?companyOf(c):"")
      + '</div></div>'
      + '<div id="pitchDetails">'+(c?detailsHTML(c):noPickHTML())+'</div>'
      : '<div class="empty"><p>No clients match these filters</p><small>Change the status, country, or state filters to see clients.</small></div>');

  ["pitchStatusFilter","pitchCountryFilter","pitchRegionFilter"].forEach(function(id){
    el(id).addEventListener("change",function(){
      state.pitchStatusFilter=el("pitchStatusFilter").value;
      state.pitchCountryFilter=el("pitchCountryFilter").value;
      state.pitchRegionFilter=el("pitchRegionFilter").value;
      renderPitch();
    });
  });
  if (candidates.length){ wireCombo("num"); wireCombo("company"); if (c) wireDetails(c); }
}

function noPickHTML(){
  return '<div class="empty"><p>Pick a client</p><small>Search by contact number or company name above.</small></div>';
}

function comboHTML(kind, label, ph, value){
  return '<div class="field" style="margin-bottom:0">'
    + '<label for="p-'+kind+'">'+label+'</label>'
    + '<div class="combo'+(value?' has-value':'')+'" id="combo-'+kind+'">'
    +   '<input type="text" id="p-'+kind+'" autocomplete="off" role="combobox" aria-expanded="false" '
    +     'aria-controls="list-'+kind+'" placeholder="'+esc(ph)+'" value="'+esc(value||"")+'">'
    +   '<button class="combo-clear" type="button" aria-label="Clear">&times;</button>'
    +   '<ul class="combo-list" id="list-'+kind+'" role="listbox"></ul>'
    + '</div></div>';
}

function wireCombo(kind){
  var box = el("combo-"+kind), input = el("p-"+kind), list = el("list-"+kind);
  var active = -1, matches = [];

  function matchesFor(q){
    q = (q||"").trim().toLowerCase();
    var qd = q.replace(/\D/g,"");
    return pitchCandidates().filter(function(r){
      if (!q) return true;
      var name = (companyOf(r)+" "+contactOf(r)).toLowerCase();
      if (kind === "num"){
        var d = String(r.number||"").replace(/\D/g,"");
        return (qd.length > 0 && d.indexOf(qd) > -1) || name.indexOf(q) > -1;
      }
      return companyOf(r).toLowerCase().indexOf(q) > -1 || name.indexOf(q) > -1;
    });
  }
  function draw(){
    matches = matchesFor(input.value);
    if (!matches.length){ list.innerHTML = '<li class="none">Nothing matches</li>'; return; }
    list.innerHTML = matches.map(function(r,i){
      var on = i === active ? ' class="on"' : '';
      return kind === "num"
        ? '<li data-i="'+i+'"'+on+'><b class="num">'+esc(prettyNum(r.number))+'</b><span>'+esc(companyOf(r))+(contactOf(r)?' \u00b7 '+esc(contactOf(r)):'')+'</span></li>'
        : '<li data-i="'+i+'"'+on+'><b>'+esc(companyOf(r)||"(No company name)")+'</b><span>'+esc(contactOf(r))+(r.number?' \u00b7 '+esc(prettyNum(r.number)):'')+'</span></li>';
    }).join("");
    Array.prototype.forEach.call(list.querySelectorAll("[data-i]"), function(li){
      li.addEventListener("mousedown", function(e){ e.preventDefault(); pick(matches[+li.dataset.i]); });
    });
  }
  function open(){ closeAllCombos(); box.classList.add("is-open"); input.setAttribute("aria-expanded","true"); draw(); }
  function close(){ box.classList.remove("is-open"); input.setAttribute("aria-expanded","false"); active = -1; }
  function pick(r){ if (!r) return; state.pitchId = r.id; state.msgTouched = false; state.draft = null; renderPitch(); }

  input.addEventListener("focus", open);
  input.addEventListener("input", function(){
    active = -1;
    box.classList.toggle("has-value", !!input.value);
    if (state.pitchId){
      state.pitchId = null; state.msgTouched = false; state.draft = null;
      var other = kind === "num" ? "company" : "num";
      var oi = el("p-"+other);
      if (oi){ oi.value = ""; el("combo-"+other).classList.remove("has-value"); }
      var d = el("pitchDetails"); if (d) d.innerHTML = noPickHTML();
    }
    open();
  });
  input.addEventListener("blur", function(){ setTimeout(close, 130); });
  input.addEventListener("keydown", function(e){
    if (e.key === "ArrowDown" || e.key === "ArrowUp"){
      e.preventDefault();
      if (!box.classList.contains("is-open")) open();
      if (!matches.length) return;
      active += (e.key === "ArrowDown" ? 1 : -1);
      if (active < 0) active = matches.length - 1;
      if (active >= matches.length) active = 0;
      draw();
      var on = list.querySelector("li.on"); if (on && on.scrollIntoView) on.scrollIntoView({block:"nearest"});
    } else if (e.key === "Enter"){
      if (matches.length){ e.preventDefault(); pick(matches[active > -1 ? active : 0]); }
    } else if (e.key === "Escape"){ close(); }
  });
  box.querySelector(".combo-clear").addEventListener("click", function(){
    state.pitchId = null; state.msgTouched = false; state.draft = null;
    renderPitch();
    var again = el("p-"+kind); if (again) again.focus();
  });
}

function closeAllCombos(){
  Array.prototype.forEach.call(document.querySelectorAll(".combo.is-open"), function(b){
    b.classList.remove("is-open");
    var i = b.querySelector("input"); if (i) i.setAttribute("aria-expanded","false");
  });
}

function detailsHTML(c){
  var dialDigits = waDigits(c.number);
  var currentStatus = c.status||"Contacted once", statusValues = STATUSES.slice();
  if (statusValues.indexOf(currentStatus)<0) statusValues.push(currentStatus);
  var stOpts = statusValues.map(function(st){
    return '<option value="'+esc(st)+'"'+(currentStatus===st?" selected":"")+'>'+esc(st)+'</option>';
  }).join("");
  var mail = c.email ? '<a class="btn ghost" href="'+esc(gmailHref(c.email))+'" target="_blank" rel="noopener">'+ICON.mail+'Email</a>' : '';
  var website = c.website ? '<a class="btn ghost" href="'+esc(tidyUrl(c.website))+'" target="_blank" rel="noopener">'+ICON.globe+'Website</a>' : '';
  var instagram = c.instagram ? '<a class="btn ghost" href="'+esc(tidyInstagram(c.instagram))+'" target="_blank" rel="noopener">'+ICON.instagram+'Instagram</a>' : '';
  return '<div class="card step">'
    + '<div class="pitch-head"><div><b>'+esc(companyOf(c)||"(No company name)")+'</b>'
    + (contactOf(c)?'<span class="c-sub client-contact">'+esc(contactOf(c))+'</span>':'')
    + (c.country||c.region?'<span class="c-sub client-contact">'+esc([c.region,c.country].filter(Boolean).join(", "))+'</span>':'')+'</div>'
    +   '<select class="status-sel '+sclass(currentStatus)+'" id="p-status" aria-label="Change client status">'+stOpts+'</select>'
    + '</div>'
    + '<div class="contact-actions">'
    + (dialDigits.length >= 7 ? '<a class="btn ghost" href="tel:+'+dialDigits+'">'+ICON.phone+'Call '+esc(prettyNum(c.number))+'</a>' : '')
    + mail+website+instagram
    + (!c.number?'<span class="note">No contact number saved.</span>':'')
    + '</div>'
    + '</div>'
    + '<div class="card step">'
    + '<div class="field" style="margin-bottom:0">'
    + '<div class="msg-head"><label for="p-msg" style="margin:0">Your message</label></div>'
    + '<textarea id="p-msg" placeholder="Write what you want to send"></textarea>'
    + '<div class="message-actions">'
    +   '<button class="chip" id="clearMessage" type="button">Clear</button>'
    +   '<button class="chip" id="resetMessage" type="button">Reset message</button>'
    + '</div></div>'
    + '<div class="send-row">'
    +   '<button class="btn primary" id="sendWa">'+ICON.wa+'Send on WhatsApp</button>'
    +   '<span class="note">Opens WhatsApp with the message ready \u2014 you still press send there.</span>'
    + '</div>'
    + '</div>';
}

function wireDetails(c){
  var w = el("pitchDetails"), msg = el("p-msg");
  msg.value = state.msgTouched && state.draft != null ? state.draft : template(c);
  msg.addEventListener("input", function(){ state.msgTouched = true; state.draft = msg.value; });

  var stSel = el("p-status");
  if (stSel){
    stSel.addEventListener("change", async function(){
      var v = stSel.value;
      stSel.className = "status-sel " + sclass(v) + " flash";
      try{
        await patchClient(c.id, {status:v});
        toast("Moved to \u201c"+v+"\u201d");
      }catch(e){ toast("Couldn\u2019t update the status"); }
    });
  }

  el("clearMessage").addEventListener("click", function(){
    msg.value = "";
    state.msgTouched = true;
    state.draft = "";
    msg.focus();
  });
  el("resetMessage").addEventListener("click", function(){
    msg.value = template(c);
    state.msgTouched = false;
    state.draft = null;
    msg.focus();
  });
  el("sendWa").addEventListener("click", function(){
    var d = waDigits(c.number);
    if (d.length < 7 || d.length > 15){ toast("That number doesn\u2019t look complete"); return; }
    var text = msg.value.trim();
    if (!text){ toast("Write a message first"); msg.focus(); return; }
    window.open("https://wa.me/" + d + "?text=" + encodeURIComponent(text), "_blank", "noopener");
  });
}

/* The single default message used on the Pitch page. */
function template(){
  return "Hi, I'm Naval\n\n"
    + "I am a creative experience designer. I make 3D walkthrough's from the builder's 2D floor plans. I made a sample walkthrough so that you can judge it rather than take my word for it.\n\n"
    + "https://hornbillcreativestudios.github.io/3dwalkthrough/3dwalkthrough.html\n\n"
    + "Here's why I think it's worth your time. You sell custom homes and buyers say no to custom homes that they can't picture. In this walkthrough they stand in the kitchen and switch the cabinets from white to charcoal, swap the flooring, walk around the house and experience the designed space. Your approach to close the deals stops being a 2D plan on a quote and becomes something they have already experienced themselves.\n\n"
    + "It's just a link that can be embedded into your website or sent along with your 2D plans.\n\n"
    + "Check out the attached link. Best experienced through a laptop\n\n"
    + "Thank you\nNaval D K";
}

/* ---------------- render ---------------- */

function renderAll(){
  renderChips();
  if (state.page === "list") renderList(); else state.fresh = true;
  if (state.page === "pitch") renderPitch();
}

var authGate = el("authGate");
var authError = el("authError");
el("googleSignIn").addEventListener("click", async function(){
  authError.textContent = "";
  try { await signInWithPopup(auth, googleProvider); }
  catch(e){ authError.textContent = e && e.message ? e.message : "Google sign-in failed. Please try again."; }
});
el("signOutBtn").addEventListener("click", async function(){
  try { await signOut(auth); }
  catch(e){ toast("Couldn\u2019t sign out. Please try again."); }
});

renderAll();
onAuthStateChanged(auth, function(user){
  authGate.hidden = !!user;
  el("signOutBtn").hidden = !user;
  if (user) refresh();
  else {
    state.clients = [];
    setNote("");
    renderAll();
  }
});

})();
