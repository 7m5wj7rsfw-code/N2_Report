"use strict";
(() => {
  const config=window.EQUILIBRE_CONFIG||{};
  const configured=Boolean(config.url&&config.publishableKey);
  let client=null,user=null,pending={},busy=false,retry=false,timer=null,status="Mode local",lastSuccess=null;
  const empty=()=>({days:{},goals:{}});
  const read=(k,fallback)=>{try{return JSON.parse(localStorage.getItem(k)||"null")||fallback}catch{return fallback}};
  const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
  const accountKey=uid=>key+".account."+uid;
  const pendingKey=uid=>accountKey(uid)+".pending";
  const importKey=uid=>accountKey(uid)+".imported";
  const copy=()=>JSON.parse(JSON.stringify(data));
  function statusUpdate(message,kind=""){status=message;$("accountStatus").replaceChildren();const dot=document.createElement("span");dot.className="sync-status-dot "+kind;$("accountStatus").append(dot,document.createTextNode(message));$("accountButton").classList.toggle("connected",Boolean(user));$("accountButton").title=message}
  function error(message=""){$("accountError").textContent=message}
  function refreshAccount(){const connected=Boolean(user);$("accountForm").hidden=!client||connected;$("accountConnected").hidden=!connected;$("accountEmailDisplay").textContent=user?.email||"";$("accountLogin").disabled=!client}
  function renderAll(){render();if(selected)renderDetail()}
  function valid(k,v){const id=k.split(":").at(-1);return habits.some(h=>h.id===id)&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=100000&&(k.startsWith("g:")?Number(v)>0&&/^g:[a-z]+$/.test(k):/^d:\d{4}-\d{2}-\d{2}:[a-z]+$/.test(k))}
  function apply(k,v){if(!valid(k,v))return;const parts=k.split(":");if(parts[0]==="g")data.goals[parts[1]]=Number(v);else{data.days[parts[1]]??={};data.days[parts[1]][parts[2]]=Number(v)}}
  function flatten(d){const out={};for(const [id,v] of Object.entries(d?.goals||{}))if(valid("g:"+id,v))out["g:"+id]=Number(v);for(const [date,values] of Object.entries(d?.days||{}))for(const [id,v] of Object.entries(values||{})){const k="d:"+date+":"+id;if(valid(k,v))out[k]=Number(v)}return out}
  function persistPending(){if(user&&!write(pendingKey(user.id),pending))statusUpdate("Stockage local indisponible","pending")}
  function queue(k,v){if(!user||!valid(k,v))return;pending[k]=Number(v);persistPending();statusUpdate("Modifications en attente","pending");clearTimeout(timer);timer=setTimeout(sync,350)}
  window.eqSync={storageKey:()=>user?accountKey(user.id):key,queue};
  async function sync(){
    if(!client||!user)return;
    if(busy){retry=true;return}
    const uid=user.id;busy=true;retry=false;
    try{
      statusUpdate("Synchronisation…","pending");
      let rows=[],from=0;
      while(true){const {data:batch,error:err}=await client.from("equilibre_entries").select("entry_key,value").eq("user_id",uid).order("entry_key").range(from,from+999);if(err)throw err;rows.push(...(batch||[]));if(!batch||batch.length<1000)break;from+=1000}
      if(user?.id!==uid)return;
      const remote=new Set(rows.map(r=>r.entry_key));
      for(const row of rows)if(!Object.hasOwn(pending,row.entry_key))apply(row.entry_key,Number(row.value));
      if(!read(importKey(uid),false)){
        const guest=read(key,empty());
        for(const [k,v] of Object.entries(flatten(guest)))if(!remote.has(k)&&!Object.hasOwn(pending,k)){apply(k,v);pending[k]=v}
        persistPending();write(importKey(uid),true);
      }
      save();renderAll();
      const batch=Object.entries(pending);
      if(batch.length){const {error:err}=await client.from("equilibre_entries").upsert(batch.map(([entry_key,value])=>({user_id:uid,entry_key,value})),{onConflict:"user_id,entry_key"});if(err)throw err;if(user?.id!==uid)return;for(const [k,v] of batch)if(pending[k]===v)delete pending[k];persistPending();}
      lastSuccess=Date.now();error();statusUpdate(Object.keys(pending).length?"Modifications en attente":"Synchronisé à "+new Intl.DateTimeFormat("fr-FR",{hour:"2-digit",minute:"2-digit"}).format(new Date(lastSuccess)),Object.keys(pending).length?"pending":"ok");
    }catch(e){if(user?.id===uid){statusUpdate("Hors ligne ou synchronisation indisponible — données locales conservées","pending");error("La synchronisation sera retentée automatiquement. Tes changements restent sur cet appareil.");console.warn("Équilibre sync:",e?.message||"Erreur");}}
    finally{busy=false;if(retry&&user){retry=false;setTimeout(sync,100)}}
  }
  function sessionChanged(session){const next=session?.user||null;if(next?.id===user?.id){user=next;refreshAccount();return;}if(user){write(accountKey(user.id),copy());persistPending();}user=next;pending={};if(user){data=read(accountKey(user.id),empty());pending=read(pendingKey(user.id),{});for(const [k,v] of Object.entries(pending))apply(k,v);statusUpdate("Connexion établie, synchronisation…","pending");setTimeout(sync,0);}else{data=read(key,empty());statusUpdate(configured?"Mode local · non connecté":"Mode local · serveur à configurer");}renderAll();refreshAccount();}
  function openAccount(){refreshAccount();$("accountDialog").showModal()}
  $("accountIcon").innerHTML=icon("check");$("accountClose").innerHTML=icon("x");$("accountButton").onclick=openAccount;$("accountClose").onclick=()=>$("accountDialog").close();
  $("accountDialog").addEventListener("click",e=>{if(e.target===$("accountDialog"))$("accountDialog").close()});
  $("accountForm").onsubmit=async e=>{e.preventDefault();if(!client)return;error();$("accountLogin").disabled=true;try{const result=await client.auth.signInWithPassword({email:$("accountEmail").value.trim(),password:$("accountPassword").value});$("accountPassword").value="";if(result.error){error("Connexion impossible : vérifie tes identifiants.");return;}sessionChanged(result.data.session);$("accountDialog").close()}catch{error("Connexion momentanément indisponible.")}finally{$("accountLogin").disabled=false}};
  $("accountLogout").onclick=async()=>{if(!client)return;if(Object.keys(pending).length){await sync();if(Object.keys(pending).length){error("Des changements restent en attente. Réessaie lorsque la connexion sera rétablie.");return;}}const {error:err}=await client.auth.signOut({scope:"local"});if(err){error("Impossible de se déconnecter pour le moment.");return;}sessionChanged(null);$("accountDialog").close()};
  $("accountSync").onclick=sync;
  $("exportData").onclick=()=>{const lines=["Date;Habitude;Valeur;Objectif actuel;Unité;Coefficient"];for(const date of Object.keys(data.days).sort())for(const h of habits)if(Object.hasOwn(data.days[date],h.id))lines.push([date,h.name,fmt(data.days[date][h.id]),fmt(target(h)),h.unit,fmt(h.weight)].join(";"));const url=URL.createObjectURL(new Blob(["\uFEFF"+lines.join("\r\n")],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="equilibre-historique.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};
  window.addEventListener("online",sync);window.addEventListener("focus",()=>{if(user&&!busy)sync()});document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&user)sync()});setInterval(()=>{if(user&&document.visibilityState==="visible")sync()},15000);
  if(!configured){statusUpdate("Mode local · serveur à configurer");refreshAccount();return;}
  statusUpdate("Connexion au service…","pending");
  const sdk=document.createElement("script");sdk.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0";sdk.async=true;
  sdk.onerror=()=>{statusUpdate("Service indisponible · mode local","pending");refreshAccount()};
  sdk.onload=()=>{try{client=window.supabase.createClient(config.url,config.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});client.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>sessionChanged(session),0)});client.auth.getSession().then(({data:state,error:err})=>{if(err)throw err;sessionChanged(state.session);if(!state.session)statusUpdate("Mode local · non connecté");refreshAccount()}).catch(()=>{statusUpdate("Connexion indisponible · mode local","pending");refreshAccount()})}catch{statusUpdate("Configuration indisponible · mode local","pending");refreshAccount()}};
  document.head.append(sdk);
})();
