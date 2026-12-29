const el=id=>document.getElementById(id)
const escapeText=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let data=JSON.parse(localStorage.getItem('supper')||'null')||{weeks:{},recipes:[
 ['Lemon & pea spaghetti',['200 g spaghetti','1 lemon','150 g peas','2 tbsp olive oil'],'Boil spaghetti, adding peas for the last 3 minutes. Drain and toss with oil, lemon zest and juice.'],
 ['Tomato basil toast',['2 tomatoes','4 slices sourdough','1 tbsp olive oil','Fresh basil'],'Toast the bread. Top with diced tomato, oil and torn basil.'],
 ['Chickpea salad',['1 can chickpeas','1 lemon','2 tomatoes','1 cucumber','2 tbsp olive oil'],'Drain chickpeas, chop vegetables and toss with lemon juice and oil.'],
 ['Spinach omelette',['3 eggs','50 g spinach','1 tbsp olive oil'],'Wilt spinach in oil. Add beaten eggs and cook until set.']
].map(([name,ingredients,method])=>({name,ingredients,method}))}
let cloud,offset=0,day=0,shopping=false,editing,query=''
const syncButton=el('sync')
const syncStatus=text=>el('status').textContent=text
let baseline,stopWatch,busy=false,waiting=false
function save(){
 localStorage.setItem('supper',JSON.stringify(data))
 if(cloud)flush()
 else localStorage.removeItem('saucyLive')
}
function applyCloud(value){
 const y=window.scrollY
 data=JSON.parse(value)
 localStorage.setItem('supper',value)
 render()
 window.scrollTo(0,y)
}
function pauseSync(error){
 stopWatch?.()
 cloud=null
 localStorage.removeItem('saucyLive')
 syncButton.textContent='Connect Google'
 syncStatus('Sync paused · saved locally')
 if(error.message==='conflict')alert('Both devices changed the same data. Your copy is saved here. Review your changes before reconnecting and loading the cloud copy.')
}
function listen(){
 stopWatch?.()
 const active=cloud
 stopWatch=active.watch(value=>{
  if(active!==cloud||busy||!value)return
  if(value===baseline){syncStatus('Synced');return}
  if(document.querySelector('dialog[open]')||drag){waiting=true;return}
  baseline=value
  applyCloud(value)
  syncStatus('Synced')
 },pauseSync)
}
function resumeUpdates(){
 if(waiting&&cloud&&!busy&&!document.querySelector('dialog[open]')){
  waiting=false
  listen()
 }
}
document.addEventListener('close',resumeUpdates,true)
document.addEventListener('dragend',()=>setTimeout(resumeUpdates))
async function flush(){
 if(busy)return
 busy=true
 stopWatch?.()
 syncButton.disabled=true
 syncStatus('Saving…')
 localStorage.removeItem('saucyLive')
 try{
  while(true){
   const sent=JSON.stringify(data)
   baseline=await cloud.write(baseline,sent)
   const latest=JSON.stringify(data)
   if(latest===sent){
    if(baseline!==sent)applyCloud(baseline)
    break
   }
   if(baseline!==sent)applyCloud(JSON.stringify(reconcile(JSON.parse(sent),data,JSON.parse(baseline))))
  }
  localStorage.setItem('saucyLive','yes')
  syncStatus('Synced')
 }catch(error){pauseSync(error)}
 finally{busy=false;syncButton.disabled=false}
 if(cloud)listen()
}
syncButton.hidden=!config
async function startSync(auto=false){
 syncButton.disabled=true
 const initial=JSON.stringify(data)
 syncStatus('Connecting…')
 try{
  if(cloud){
   stopWatch?.()
   const active=cloud
   cloud=null
   localStorage.removeItem('saucyLive')
   syncButton.textContent='Connect Google'
   syncStatus('Saved locally')
   await active.logout()
   return
  }
  const c=await connect(auto)
  if(initial!==JSON.stringify(data)||document.querySelector('dialog[open]'))throw Error('Local edits')
  if(c.saved&&c.saved!==initial){
   if(!auto&&localStorage.getItem('supper')&&!confirm('Load your Google account list? This replaces the local copy on this device. Cancel to keep it.')){
    syncStatus('Saved locally');return
   }
   applyCloud(c.saved)
  }
  cloud=c
  baseline=c.saved
  syncButton.textContent='Disconnect'
  if(!baseline){await flush();return}
  localStorage.setItem('saucyLive','yes')
  listen()
  syncStatus('Synced')
 }catch(error){
  syncStatus('Saved locally · reconnect')
  if(!auto)alert('Could not sync. '+(error.code||error.message))
 }finally{syncButton.disabled=false}
}
syncButton.onclick=()=>startSync()
window.addEventListener('offline',()=>{if(cloud)syncStatus('Offline · saved locally')})
window.addEventListener('online',()=>{if(cloud&&!busy){syncStatus('Refreshing…');listen()}})
function date(i){
 const d=new Date()
 d.setDate(d.getDate()-(d.getDay()+6)%7+offset*7+i)
 return d
}
function week(){
 return data.weeks[date(0).toDateString()]??={menu:{},checked:[]}
}
function aisle(line){
 return /tomato|lemon|spinach|basil|onion|cucumber|garlic|carrot|apple|potato|lettuce/i.test(line)?'Produce':/milk|cheese|egg|butter|yogurt/i.test(line)?'Dairy & eggs':/beef|chicken|pork|salmon/i.test(line)?'Meat & seafood':/bread|sourdough|bun\b/i.test(line)?'Bakery':'Pantry & other'
}

function slots(w,d){
 return Object.keys(w.menu).map(Number).filter(k=>k%7===d)
}
function appendSlot(w,d){
 const last=slots(w,d).at(-1)
 return last==null?d:last+7
}
let storeMode=false
function showStore(enabled){
 storeMode=enabled
 shopping=true
 document.body.classList.toggle('store',enabled)
 render()
 el('book').scrollTop=0
 window.scrollTo(0,0)
}
el('quickShop').onclick=()=>showStore(true)
function render(){
 const scroll=shopping?el('book')?.scrollTop:0
 const w=week()
 w.batch??={}
 w.included??={}
 w.excluded??=[]
 const meals=Object.entries(w.menu).flatMap(([i,id])=>w.included[i]?Array(w.batch[i]||1).fill(data.recipes[id]):[])
 const keys=[]
 const all=groceries(meals,keys)

 w.extras??={}
 w.edits??={}
 w.done??=Object.fromEntries(keys.map((key,i)=>[key,w.checked.includes(all[i])?all[i]:null]))
 for(const [key,label] of Object.entries(w.extras)){keys.push(key);all.push(label)}
 keys.forEach((key,i)=>{if(w.edits[key])all[i]=w.edits[key]})
 w.deleted??=[]
 const visible=keys.map((_,i)=>i).filter(i=>!w.deleted.includes(keys[i]))
 const items=visible.filter(i=>!w.excluded.includes(keys[i]))
 const fmt=i=>date(i).toLocaleDateString('en-US',{month:'short',day:'numeric'})
 el('range').textContent=fmt(0)+' – '+fmt(6)+', '+date(6).getFullYear()
 el('title').textContent=offset?'Weekly menu':'This week’s menu'
 content.innerHTML=`<article><div class="bar"><h2>Dinners</h2><small>${new Set(Object.keys(w.menu).map(k=>k%7)).size} of 7 planned</small></div>
 ${Array.from({length:7},(_,i)=>{

 const dishes=slots(w,i)
 const next=appendSlot(w,i)
 return `<section data-append="${next}" class="dinner ${day%7===i?'current':''}">
 <button class="date plain" data-day="${i}">${date(i).toLocaleDateString('en-US',{weekday:'short'})}<span>${date(i).getDate()}</span></button>
 <div>${dishes.map(i=>{
 const r=data.recipes[w.menu[i]]
 return `<div data-slot="${i}" draggable="true" data-meal="${i}" class="slot meal">
 <button class="dishName" data-view="${w.menu[i]}" data-from="${i}">${escapeText(r.name)}</button>
 <div class="dishTools">
 <select aria-label="Batch size" data-size="${i}">${[1,2,3].map(n=>`<option value="${n}" ${n===(w.batch[i]||1)?'selected':''}>${n}×</option>`).join('')}</select>
 <button data-shift="${i}" title="Move to another day">Move</button>
 <button data-list="${i}" aria-pressed="${!!w.included[i]}" title="Toggle shopping list">${w.included[i]?'✓ On list':'+ Add to list'}</button>
 <button aria-label="Remove dish" title="Remove from this day" data-remove="${i}">×</button>
 </div></div>`
 }).join('')}

 <button class="empty append" data-slot="${next}" data-day="${i}">${dishes.length?'＋ Add another dish':'＋ Choose or drop a recipe'}</button>
 </div></section>`
 }).join('')}</article>
 <article id="book"><nav><button id="plan" class="${shopping?'':'active'}">Recipes</button><button id="shop" class="${shopping?'active':''}">Shopping list · ${items.length}</button></nav><div id="panel"></div></article>`
 if(shopping){

 renderGroceries(w,all,keys,items,visible.filter(i=>w.excluded.includes(keys[i])))
 el('book').scrollTop=scroll||0
 return
 }
 el('panel').innerHTML='<div class="bar"><h2>Recipe box</h2><button class="primary" id="add">＋ New recipe</button></div><input id="search" placeholder="Search recipes or ingredients"><small id="target"></small><div id="results"></div>'
 el('target').textContent='Drag to a day or add to '+date(day%7).toLocaleDateString('en-US',{weekday:'long'})
 el('search').value=query
 el('search').oninput=e=>{query=e.target.value;filter()}
 el('add').onclick=()=>edit()
 filter()
}
function filter(){
 el('results').innerHTML=data.recipes.map((r,i)=>r&&!r.deleted&&[r.name,...r.ingredients].join(' ').toLowerCase().includes(query.toLowerCase())?`<div class="row recipe" draggable="true" data-recipe="${i}"><button class="plain" data-view="${i}">⠿  ${escapeText(r.name)}<small>${r.ingredients.length} ingredients</small></button><button data-pick="${i}">＋ Add</button></div>`:'').join('')||'No matching recipes'
}
function assign(i,id){
 const w=week()
 w.menu[i]=id
 delete w.batch[i];delete w.included[i]
 day=i%7
 save();render()
}
function view(id,from){
 const r=data.recipes[id],n=week().batch[from]||1
 card.innerHTML=`<button class="close" onclick="card.close()">×</button><h2>${escapeText(r.name)}</h2><h3>Ingredients · ${n}×</h3><ul>${groceries(Array(n).fill(r)).map(x=>'<li>'+escapeText(x)+'</li>').join('')}</ul><p style="white-space:pre-wrap">${escapeText(r.method||'')}</p>${r.deleted?'':`<button id="revise">Edit original recipe</button> <button id="erase" class="danger">Delete recipe</button>`}`

 if(!r.deleted){
 el('erase').onclick=()=>{
 const used=Object.values(data.weeks).some(w=>Object.values(w.menu).includes(id))
 if(!confirm('Delete “'+r.name+'” from your recipe box?'+(used?' Existing plans and shopping lists will keep their copies.':'')))return
 // Preserve indices referenced by scheduled meals.
 data.recipes[id]=used?{...r,deleted:true}:null
 card.close();save();render()
 }
 el('revise').onclick=()=>{card.close();edit(id)}
 }
 card.showModal()
}
function moveDish(from,to){
 const w=week()
 if(from%7===to)return
 const target=appendSlot(w,to)
 for(const field of [w.menu,w.batch,w.included]){
 if(from in field)field[target]=field[from]
 else delete field[target]
 delete field[from]
 }
 day=to
 save();render()
}
function chooseDay(from){
 card.innerHTML=`<button class="close" onclick="card.close()">×</button><h2>Move dish</h2>
 <p>${escapeText(data.recipes[week().menu[from]].name)}</p>
 <div class="dayChoices">${Array.from({length:7},(_,d)=>`<button data-to="${d}" ${from%7===d?'disabled':''}>${date(d).toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'})}</button>`).join('')}</div>`
 card.querySelectorAll('[data-to]').forEach(btn=>btn.onclick=()=>{card.close();moveDish(from,+btn.dataset.to)})
 card.showModal()
}
content.onclick=e=>{
 const button=e.target.closest('button')
 if(!button)return
 const a=button.dataset,w=week()
 if(button.id==='plan'||button.id==='shop')shopping=button.id==='shop'
 else if('view'in a)return view(+a.view,a.from)
 else if('day'in a){day=+a.day;shopping=false}
 else if('list'in a){w.included[a.list]=!w.included[a.list];save()}
 else if('shift'in a)return chooseDay(+a.shift)
 else if('remove'in a){day=a.remove%7;delete w.menu[a.remove];delete w.included[a.remove];delete w.batch[a.remove];save()}
 else if('pick'in a){assign(appendSlot(w,day),+a.pick);if(innerWidth<761)el('title').scrollIntoView();return}
 else return
 render()
 if('day'in a)el('book').scrollIntoView({block:'nearest'})
}
content.onchange=e=>{
 const i=e.target.dataset.size
 if(i!=null){week().batch[i]=+e.target.value;save();render()}
}
let drag
content.ondragstart=e=>{
 drag=e.target.dataset
 e.dataTransfer.setData('text/plain',e.target.innerText)
}
function destination(e){

 if(drag?.grocery!=null)return e.target.closest('[data-grocery],[data-group]')
 if(drag?.recipe!=null)return e.target.closest('[data-slot],[data-append]')
 if(drag?.meal!=null){
 const dinner=e.target.closest('[data-append]')
 if(dinner)return +dinner.dataset.append%7===+drag.meal%7?null:dinner
 return e.target.closest(shopping?'#book':'#shop')
 }
 return null
}
function clearDrop(){document.querySelector('.over')?.classList.remove('over','before')}
content.ondragover=e=>{
 clearDrop()
 const dest=destination(e)
 if(dest){e.preventDefault();dest.classList.add('over');dest.classList.toggle('before',e.clientY<dest.getBoundingClientRect().top+dest.offsetHeight/2)}
}
content.ondragend=()=>{clearDrop();drag=null}
content.ondrop=e=>{
 const dest=destination(e)
 if(!dest)return
 e.preventDefault()

 if(drag.grocery!=null){
 const rect=dest.getBoundingClientRect()
 moveGrocery(+drag.grocery,dest,e.clientY>rect.top+rect.height/2)
 }
 else if(drag.recipe!=null)assign(Number(dest.dataset.slot??dest.dataset.append),+drag.recipe)
 else if(dest.dataset.append!=null)moveDish(+drag.meal,+dest.dataset.append%7)
 else{week().included[drag.meal]=true;shopping=true;save();render()}
 drag=null
}
function fill(r){dish.value=r.name;ingredients.value=r.ingredients.join('\n');method.value=r.method||''}
function edit(i){
 editing=i;form.reset();el('error').textContent='';form.querySelector('details').open=false
 heading.textContent=i==null?'New recipe':'Edit recipe'
 if(i!=null)fill(data.recipes[i])
 editor.showModal()
}
form.onsubmit=e=>{
 e.preventDefault()
 const lines=ingredients.value.split('\n').map(s=>s.trim()).filter(Boolean)
 if(!dish.value.trim()||!lines.length)return alert('Enter a name and ingredients.')
 data.recipes[editing??data.recipes.length]={name:dish.value.trim(),ingredients:lines,method:method.value}
 query='';save();editor.close();render()
}
async function loadPage(read){
 el('error').textContent='Reading recipe…'
 try{fill(parseRecipe(await read()));el('error').textContent='Review the recipe below before saving.'}
 catch(e){el('error').textContent=e.message.startsWith('No structured')?e.message:'Could not read this link. Save the recipe page as HTML and select that file here.'}
}
fetchPage.onclick=()=>loadPage(async()=>{
 const url=new URL(el('link').value)
 if(url.protocol!=='https:')throw Error()
 const response=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(10000)})
 if(!response.ok)throw Error()
 return response.text()
})
el('file').onchange=e=>loadPage(()=>e.target.files[0].text())
prev.onclick=()=>{day=0;offset--;render()}
next.onclick=()=>{day=0;offset++;render()}
today.onclick=()=>{day=0;offset=0;render()}
let moveGrocery
function renderGroceries(w,all,keys,items,hidden){
 const aisles=['Produce','Dairy & eggs','Meat & seafood','Bakery','Pantry & other','Miscellaneous','Home','Personal Care',...(data.categories||[])]
 w.order??=[]
 w.aisles??={}
 const rank=i=>w.order.includes(keys[i])?w.order.indexOf(keys[i]):Infinity
 const bought=i=>w.done[keys[i]]===all[i]
 const group=i=>w.aisles[keys[i]]??aisles.indexOf(aisle(all[i]))
 const groups=aisles.map((_,g)=>items.filter(i=>group(i)===g).sort((a,b)=>rank(a)-rank(b)))
 function commit(){save();render()}
 function move(i,g,pos){
 const source=groups[group(i)]
 source.splice(source.indexOf(i),1)
 groups[g].splice(pos,0,i)
 w.aisles[keys[i]]=g
 w.order=groups.flat().map(n=>keys[n])
 commit()
 }
 moveGrocery=(i,dest,after)=>{
 const target=dest.closest('[data-grocery]')
 const g=+dest.closest('[data-group]').dataset.group
 if(target&&+target.dataset.grocery===i)return
 const others=groups[g].filter(n=>n!==i)
 move(i,g,target?others.indexOf(+target.dataset.grocery)+Number(after):others.length)
 }
 const ordered=groups.flat()
 const options=aisles.map((name,g)=>`<option value="${g}">${escapeText(name)}</option>`).join('')
 function editItem(ids=[]){
 const first=ids[0],merge=ids.length>1
 const parts=ids.map(i=>all[i].match(/^(?:(\d+(?:\.\d+)?|\d+\/\d+)\s+)?(?:(cups?|tbsp|tsp|g|kg|oz|lbs?|ml|liters?|cans?|bags?|boxes|packs?)\s+)?(.+)$/i))
 const [,qty='',unit='',name='']=parts[0]||[]
 const sum=merge&&parts.every(p=>p[1]&&Number.isFinite(+p[1])&&(p[2]||'')===unit)
 card.innerHTML=`<button class="close" onclick="card.close()">×</button>
 <h2>${merge?'Combine items':ids.length?'Edit item':'Add item'}</h2>
 ${merge?'<ul>'+ids.map(i=>'<li>'+escapeText(all[i])+'</li>').join('')+'</ul><p>Review the total. The combined item replaces these entries for this week and stays fixed when recipes change.</p>':''}
 <form id="itemForm">
 <label>Item<input required maxlength="150" id="itemName" placeholder="e.g. Dish soap"></label>
 <div class="pair"><label>Quantity<input id="qty" maxlength="24" placeholder="Optional"></label><label>Unit<input id="unit" maxlength="32" placeholder="Optional"></label></div>
 <label>Category <select id="cat">${options}<option value="-1">＋ New category</option></select></label>
 <input hidden id="custom" placeholder="Category name" maxlength="40">
 <button class="primary">${merge?'Combine':ids.length?'Save changes':'Add item'}</button></form>`
 el('itemName').value=name
 el('qty').value=sum?+parts.reduce((n,p)=>n+Number(p[1]),0).toFixed(3):merge?'':qty
 el('unit').value=unit
 const cat=el('cat')
 cat.value=ids.length?group(first):5
 cat.onchange=()=>{el('custom').hidden=cat.value!=='-1';el('custom').required=!el('custom').hidden}
 el('itemForm').onsubmit=e=>{
 e.preventDefault()
 const label=['qty','unit','itemName'].map(id=>el(id).value.trim()).filter(Boolean).join(' ')
 if(!el('itemName').value.trim())return el('itemName').focus()
 let g=+cat.value
 if(g===-1){
 const category=el('custom').value.trim()
 if(!category)return el('custom').focus()
 g=aisles.findIndex(x=>x.toLowerCase()===category.toLowerCase())
 if(g<0){(data.categories??=[]).push(category);g=aisles.length}
 }
 const key=ids.length===1?keys[first]:'extra-'+crypto.randomUUID()
 const checked=ids.length&&ids.every(bought)
 if(merge)w.deleted.push(...ids.map(i=>keys[i]))
 if(key.startsWith('extra-'))w.extras[key]=label
 else w.edits[key]=label
 if(checked)w.done[key]=label
 else delete w.done[key]
 w.aisles[key]=g
 card.close();commit()
 }
 card.showModal()
 }
 function chooseCombine(){
 card.innerHTML='<button class="close" onclick="card.close()">×</button><h2>Combine items</h2><p>Select at least two items.</p>'+ordered.map(i=>`<label><input type="checkbox" value="${i}">${escapeText(all[i])}</label>`).join('')+'<button class="primary" id="review" disabled>Review total</button>'
 const selected=()=>Array.from(card.querySelectorAll('input:checked'),x=>+x.value)
 card.querySelectorAll('input').forEach(x=>x.onchange=()=>el('review').disabled=selected().length<2)
 el('review').onclick=()=>{const ids=selected();card.close();editItem(ids)}
 card.showModal()
 }
 function historyView(){
 const trips=data.trips||[]
 card.innerHTML='<button class="close" onclick="card.close()">×</button><h2>Shopping history</h2>'+(!trips.length?'<p>Use Save trip to keep a dated copy of your list.</p>':'<label>Trip <select id="trip"></select></label><label><input type="checkbox" id="onlyBought">Purchased only</label><div id="receipt"></div>')
 if(trips.length){
 const select=el('trip')
 trips.forEach((t,i)=>select.add(new Option(new Date(t.time).toLocaleString(),i)))
 function receipt(){
 const lines=trips[select.value].lines.filter(x=>!el('onlyBought').checked||x.checked)
 el('receipt').innerHTML=lines.map(x=>`<p>${x.checked?'✓':'○'} ${escapeText(x.label)} <small>· ${escapeText(x.category)}</small></p>`).join('')||'No purchased items.'
 }
 select.onchange=el('onlyBought').onchange=receipt
 receipt()
 }
 card.showModal()
 }
 function line(i,excluded=false){
 return `<div class="grocery ${bought(i)&&!excluded?'bought':''}" ${excluded?'':`draggable="${!storeMode}" data-grocery="${i}"`}>
 ${excluded?'':`<label class="tick"><input type="checkbox" value="${i}" ${bought(i)?'checked':''}></label>`}
 <button class="itemText" data-edititem="${i}">${escapeText(all[i])}</button>
 <div class="actions">${excluded?'':`<button data-move="${i}">Move</button>`}<button data-exclude="${i}">${excluded?'Restore':'Exclude'}</button><button class="danger" data-delete="${i}">Delete</button></div></div>`
 }
 const panel=el('panel')
 const count=()=>items.filter(i=>!bought(i)).length+' left'
 panel.innerHTML=`<div class="list">
 <div class="shopHead"><div class="bar"><h2 id="remain">${count()}</h2><button id="mode">${storeMode?'Exit shopping':'Shopping mode'}</button></div>
 <div class="tools"><button class="primary" id="extra">＋ Item</button><button id="combine" ${items.length<2?'disabled':''}>Combine</button><button id="snapshot" ${items.length?'':'disabled'}>Save trip</button><button id="historyBtn">History</button></div></div>
 <p>${storeMode?escapeText(el('range').textContent)+' · Tap a name to edit.':'Drag dishes here or add items directly. Tap a name to edit.'}</p>
 ${groups.map((ids,g)=>ids.length?`<section data-group="${g}"><h3>${escapeText(aisles[g])}</h3>${ids.map(i=>line(i)).join('')}</section>`:'').join('')}
 ${hidden.length&&!storeMode?'<h3>Excluded this week</h3>'+hidden.map(i=>line(i,true)).join(''):''}</div>`
 panel.querySelectorAll('.tick input').forEach(box=>box.setAttribute('aria-label','Purchased '+all[box.value]))
 panel.onchange=e=>{
 const i=e.target.value
 if(e.target.checked)w.done[keys[i]]=all[i]
 else delete w.done[keys[i]]
 e.target.closest('.grocery').classList.toggle('bought',e.target.checked)
 el('remain').textContent=count()
 save()
 }
 panel.onclick=e=>{
 const a=e.target.dataset
 if(e.target.id==='mode')return showStore(!storeMode)
 if(e.target.id==='extra')return editItem()
 if(e.target.id==='combine')return chooseCombine()
 if(e.target.id==='historyBtn')return historyView()
 if(e.target.id==='snapshot'){
 const lines=ordered.map(i=>({label:all[i],category:aisles[group(i)],checked:bought(i)}))
 ;(data.trips??=[]).unshift({time:Date.now(),lines})
 save();historyView();return
 }
 if(a.edititem!=null)return editItem([+a.edititem])
 if(a.exclude!=null){
 const k=keys[a.exclude]
 w.excluded=w.excluded.includes(k)?w.excluded.filter(x=>x!==k):[...w.excluded,k]
 commit()
 }else if(a.delete!=null){
 const i=+a.delete
 if(!confirm('Delete “'+all[i]+'” from this week’s list? This applies to all dishes this week. Recipes stay unchanged.'))return
 w.deleted.push(keys[i])
 delete w.done[keys[i]]
 commit()
 }else if(a.move!=null){
 const i=+a.move
 card.innerHTML=`<button class="close" onclick="card.close()">×</button><h2>Move ${escapeText(all[i])}</h2>
 <label>Aisle <select id="aisleChoice">${aisles.map((name,g)=>`<option value="${g}">${escapeText(name)}</option>`).join('')}</select></label>
 <label>Position <select id="positionChoice"></select></label><button class="primary" id="applyMove">Move item</button>`
 const choice=el('aisleChoice'),pos=el('positionChoice')
 choice.value=group(i)
 choice.onchange=()=>{
 const ids=groups[choice.value].filter(n=>n!==i)
 pos.innerHTML=ids.map(n=>'<option>Before '+escapeText(all[n])+'</option>').join('')+'<option>Last in aisle</option>'
 pos.selectedIndex=+choice.value===group(i)?groups[group(i)].indexOf(i):ids.length
 }
 choice.onchange()
 el('applyMove').onclick=()=>{card.close();move(i,+choice.value,pos.selectedIndex)}
 card.showModal()
 }
 }
}
render()

if(config&&localStorage.getItem('saucyLive'))startSync(true)
