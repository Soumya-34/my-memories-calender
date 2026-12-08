const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "mmm-calendar-v1";
const today = new Date();
let viewYear = today.getFullYear(), viewMonth = today.getMonth();
let selectedKey = dateKey(today);
let editingId = null;
let data = loadData();

function dateKey(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`}
function loadData(){try{return {...{entries:{},wallpaper:"",brightness:65,glass:"soft",accent:"lavender"},...JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}")}}catch(e){return {entries:{},wallpaper:"",brightness:65,glass:"soft",accent:"lavender"}}}
function saveData(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(data));return true}catch(e){return false}}
function monthName(y,m){return new Date(y,m,1).toLocaleDateString(undefined,{month:"long",year:"numeric"})}
function friendlyDate(key){const [y,m,d]=key.split("-").map(Number);return new Date(y,m-1,d).toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long",year:"numeric"})}
function entriesFor(key){return data.entries[key]||[]}
function render(){
  $("monthTitle").innerHTML=`${new Date(viewYear,viewMonth,1).toLocaleDateString(undefined,{month:"long"})} <span>${viewYear}</span>`;
  $("todayText").textContent=`Today is ${today.toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long"})}`;
  $("todayLabel").textContent="YOUR DAYS, YOUR MEMORIES";
  const first=new Date(viewYear,viewMonth,1), start=new Date(viewYear,viewMonth,1-first.getDay());
  const grid=$("calendarGrid");grid.innerHTML="";
  for(let i=0;i<42;i++){
    const d=new Date(start);d.setDate(start.getDate()+i);const key=dateKey(d),items=entriesFor(key);
    const btn=document.createElement("button");btn.className="day"+(d.getMonth()!==viewMonth?" muted":"")+(key===dateKey(today)?" today":"")+(key===selectedKey?" selected":"");
    btn.type="button";btn.setAttribute("aria-label",`${friendlyDate(key)}${items.length?`, ${items.length} saved items`:""}`);
    const num=document.createElement("span");num.textContent=d.getDate();btn.appendChild(num);
    if(items.length){const marks=document.createElement("span");marks.className="marks";items.slice(0,3).forEach(item=>{const dot=document.createElement("i");if(item.type==="note")dot.className="note-mark";marks.appendChild(dot)});btn.appendChild(marks)}
    btn.addEventListener("click",()=>{selectedKey=key;viewYear=d.getFullYear();viewMonth=d.getMonth();render()});grid.appendChild(btn);
  }
  renderDay();
}
function renderDay(){
  $("selectedDateTitle").textContent=friendlyDate(selectedKey);
  const area=$("dayContent");area.innerHTML="";const items=entriesFor(selectedKey);
  if(!items.length){const p=document.createElement("p");p.className="empty-state";p.textContent="Nothing saved for this day yet. Add an event, note or memory.";area.appendChild(p);return}
  items.forEach(item=>{
    const card=document.createElement("article");card.className="memory-item";
    const content=document.createElement("div");const tag=document.createElement("span");tag.className="type-tag";tag.textContent=item.type;
    const h=document.createElement("h3");h.textContent=item.title;
    const p=document.createElement("p");p.textContent=item.details||"";
    content.append(tag,h,p);const del=document.createElement("button");del.className="delete-btn";del.type="button";del.textContent="×";del.setAttribute("aria-label","Delete "+item.title);
    del.addEventListener("click",()=>{if(confirm(`Delete “${item.title}”?`)){data.entries[selectedKey]=entriesFor(selectedKey).filter(x=>x.id!==item.id);if(!data.entries[selectedKey].length)delete data.entries[selectedKey];saveData();render();toast("Memory deleted.")}});
    card.append(content,del);area.appendChild(card);
  });
}
function toast(message){const t=$("toast");t.textContent=message;t.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove("show"),2300)}
function openEvent(){editingId=null;$("eventForm").reset();$("dialogTitle").textContent="Add to your day";$("eventDialog").showModal()}
function applySettings(){
  document.documentElement.style.setProperty("--brightness",data.brightness/100);
  document.body.classList.remove("glass-strong","glass-solid","accent-mint","accent-rose","accent-gold");
  if(data.glass==="strong")document.body.classList.add("glass-strong");if(data.glass==="solid")document.body.classList.add("glass-solid");
  if(data.accent!=="lavender")document.body.classList.add("accent-"+data.accent);
  if(data.wallpaper)document.documentElement.style.setProperty("--wallpaper",`url("${data.wallpaper}")`);
  else document.documentElement.style.removeProperty("--wallpaper");
  $("brightnessRange").value=data.brightness;$("glassStyle").value=data.glass;$("accentSelect").value=data.accent;
}
function handlePhoto(file){
  if(!file)return;
  if(!file.type.startsWith("image/")){toast("Please choose an image.");return}
  const previousWallpaper=data.wallpaper;
  const reader=new FileReader();
  reader.onload=()=>{
    const img=new Image();
    img.onload=()=>{
      const makePhoto=(max,quality)=>{
        const scale=Math.min(1,max/Math.max(img.width,img.height));
        const canvas=document.createElement("canvas");
        canvas.width=Math.max(1,Math.round(img.width*scale));
        canvas.height=Math.max(1,Math.round(img.height*scale));
        canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
        return canvas.toDataURL("image/jpeg",quality);
      };
      data.wallpaper=makePhoto(1400,.7);
      if(!saveData()){
        data.wallpaper=makePhoto(900,.55);
        if(!saveData()){
          data.wallpaper=previousWallpaper;
          applySettings();
          toast("Photo could not be saved. Try a smaller image or export a backup.");
          return;
        }
      }
      applySettings();
      toast("Your photo is now the calendar background.");
    };
    img.onerror=()=>toast("Could not open that image.");
    img.src=reader.result;
  };
  reader.onerror=()=>toast("Could not read that photo. Please try another image.");
  reader.readAsDataURL(file);
}
function exportBackup(){
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="my-memories-calendar-backup.json";a.click();URL.revokeObjectURL(url);toast("Backup downloaded.");
}
function importBackup(file){
  if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const incoming=JSON.parse(reader.result);if(!incoming||typeof incoming!=="object"||!incoming.entries)throw Error();data={...data,...incoming};saveData();applySettings();render();toast("Backup restored.")}catch(e){toast("That backup file is not valid.")}};reader.readAsText(file);
}
$("prevMonth").addEventListener("click",()=>{viewMonth--;if(viewMonth<0){viewMonth=11;viewYear--}render()});
$("nextMonth").addEventListener("click",()=>{viewMonth++;if(viewMonth>11){viewMonth=0;viewYear++}render()});
$("todayBtn").addEventListener("click",()=>{viewYear=today.getFullYear();viewMonth=today.getMonth();selectedKey=dateKey(today);render()});
$("addEventBtn").addEventListener("click",openEvent);
$("eventForm").addEventListener("submit",e=>{e.preventDefault();const title=$("eventName").value.trim();if(!title)return;const item={id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),title,type:$("eventType").value,details:$("eventDetails").value.trim()};data.entries[selectedKey]=[...entriesFor(selectedKey),item];saveData();$("eventDialog").close();render();toast("Saved to your calendar.")});
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>$(b.dataset.close).close()));
$("photoBtn").addEventListener("click",()=>$("photoInput").click());$("photoNav").addEventListener("click",()=>$("photoInput").click());
$("photoInput").addEventListener("change",e=>{handlePhoto(e.target.files[0]);e.target.value=""});
$("exportBtn").addEventListener("click",exportBackup);$("backupNav").addEventListener("click",exportBackup);$("importBtn").addEventListener("click",()=>$("importInput").click());
$("calendarNav").addEventListener("click",()=>{window.scrollTo({top:0,behavior:"smooth"});$("calendarNav").classList.add("active")});
$("settingsBtn").addEventListener("click",()=>$("settingsDialog").showModal());
$("doneSettings").addEventListener("click",()=>$("settingsDialog").close());
$("brightnessRange").addEventListener("input",e=>{data.brightness=Number(e.target.value);applySettings();saveData()});
$("glassStyle").addEventListener("change",e=>{data.glass=e.target.value;applySettings();saveData()});
$("accentSelect").addEventListener("change",e=>{data.accent=e.target.value;applySettings();saveData()});
$("importInput").addEventListener("change",e=>{importBackup(e.target.files[0]);e.target.value=""});
applySettings();render();
if("serviceWorker" in navigator && location.protocol!=="file:"){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}))}
