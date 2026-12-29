const el=id=>document.getElementById(id)
const escapeText=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let data=JSON.parse(localStorage.getItem('supper')||'null')||{weeks:{},recipes:[
 ['Lemon & pea spaghetti',['200 g spaghetti','1 lemon','150 g peas','2 tbsp olive oil'],'Boil spaghetti, adding peas for the last 3 minutes. Drain and toss with oil, lemon zest and juice.'],
 ['Tomato basil toast',['2 tomatoes','4 slices sourdough','1 tbsp olive oil','Fresh basil'],'Toast the bread. Top with diced tomato, oil and torn basil.'],
 ['Chickpea salad',['1 can chickpeas','1 lemon','2 tomatoes','1 cucumber','2 tbsp olive oil'],'Drain chickpeas, chop vegetables and toss with lemon juice and oil.'],
 ['Spinach omelette',['3 eggs','50 g spinach','1 tbsp olive oil'],'Wilt spinach in oil. Add beaten eggs and cook until set.']
].map(([name,ingredients,method])=>({name,ingredients,method}))}
let cloud,offset=0,day=0,shopping=false,editing,query=''
function save(){
 const value=JSON.stringify(data)
 localStorage.setItem('supper',value)
 if(cloud)cloud.write(value).catch(()=>el('status').textContent='Sync failed · saved locally')
}
el('sync').hidden=!config
el('sync').onclick=async()=>{
 try{
 if(cloud){await cloud.logout();cloud=null;el('sync').textContent='Connect Google';el('status').textContent='Saved locally';return}
 const c=await connect()
 if(c.saved&&c.saved!==JSON.stringify(data)){
 if(!confirm('Replace this browser’s menu with the saved Google account menu?'))return
 data=JSON.parse(c.saved)
 }
 cloud=c;save();render();el('sync').textContent='Disconnect';el('status').textContent='Sync enabled'
 }catch{alert('Connection failed. Check sign-in and Firestore permissions.')}
}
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
function render(){
 const w=week()
 w.batch??={}
 w.included??={}
 w.excluded??=[]
 const meals=Object.entries(w.menu).flatMap(([i,id])=>w.included[i]?Array(w.batch[i]||1).fill(data.recipes[id]):[])
 const keys=[]
 const all=groceries(meals,keys)
 const items=all.filter((_,i)=>!w.excluded.includes(keys[i]))
 const fmt=i=>date(i).toLocaleDateString('en-US',{month:'short',day:'numeric'})
 el('range').textContent=fmt(0)+' – '+fmt(6)+', '+date(6).getFullYear()
 el('title').textContent=offset?'Weekly menu':'This week’s menu'
 content.innerHTML=`<article><div class="bar"><h2>Dinners</h2><small>${Object.keys(w.menu).filter(k=>k<7).length} of 7 planned</small></div>
 ${Array.from({length:7},(_,i)=>{
 // Main slots are 0–6. Each additional side is one multiple of seven above its day.
 const sides=Object.keys(w.menu).map(Number).filter(k=>k>=7&&k%7===i)
 let next=i+7
 while(next in w.menu)next+=7
 return `<section class="dinner ${day%7===i?'current':''}">
 <button class="date plain" data-day="${i}">${date(i).toLocaleDateString('en-US',{weekday:'short'})}<span>${date(i).getDate()}</span></button>
 <div>${[i,...sides].map(i=>{
 const r=data.recipes[w.menu[i]]
 return `<div data-slot="${i}" class="row slot ${day===i?'selected':''}">
 ${sides.length?`<small>${i<7?'Main':'Side'}</small>`:''}
 ${r?`<div draggable="true" data-meal="${i}" class="meal">
 <button class="plain" data-view="${w.menu[i]}" data-from="${i}">⠿  ${escapeText(r.name)}</button>
 <div><select aria-label="Batch size" data-size="${i}">${[1,2,3].map(n=>`<option value="${n}" ${n===(w.batch[i]||1)?'selected':''}>${n}×</option>`).join('')}</select>
 <button class="plain" data-list="${i}" title="Toggle shopping list">${!w.included[i]?'+ Add to list':'✓ On list'}</button></div></div>
 <button aria-label="Remove dish" data-remove="${i}">×</button>`:`<button class="empty" data-day="${i}">＋ Choose or drop a recipe</button>`}
 </div>`
 }).join('')}
 ${i in w.menu?`<button class="side" data-slot="${next}" data-day="${next}">${day===next?'Drop a side here':'＋ Add side'}</button>`:''}
 </div></section>`
 }).join('')}</article>
 <article id="book"><nav><button id="plan" class="${shopping?'':'active'}">Recipes</button><button id="shop" class="${shopping?'active':''}">Shopping list · ${items.length}</button></nav><div id="panel"></div></article>`
 if(shopping){
 const groups=Object.groupBy(items,aisle)
 const hidden=all.filter((_,i)=>w.excluded.includes(keys[i]))
 function line(x,restore=false){
 const n=all.indexOf(x)
 return `<div class="grocery"><label class="row">${restore?'':`<input type="checkbox" value="${items.indexOf(x)}" ${w.checked.includes(x)?'checked':''}>`}<span>${escapeText(x)}</span></label><button class="plain" data-exclude="${n}">${restore?'Restore':'Exclude'}</button></div>`
 }
 el('panel').innerHTML=`<div class="list"><p>Drag a main or side here, or tap “Add to list” on a dish.</p>
 <h2>${items.filter(x=>!w.checked.includes(x)).length} items left</h2>
 ${Object.entries(groups).map(([group,lines])=>`<h3>${group}</h3>${lines.map(x=>line(x)).join('')}`).join('')}
 ${hidden.length?'<h3>Excluded this week</h3>'+hidden.map(x=>line(x,true)).join(''):''}</div>`
 content.querySelectorAll('[data-exclude]').forEach(button=>button.onclick=()=>{
 const key=keys[button.dataset.exclude]
 w.excluded=w.excluded.includes(key)?w.excluded.filter(x=>x!==key):[...w.excluded,key]
 save();render()
 })
 content.querySelectorAll('input').forEach(box=>box.onchange=()=>{const x=items[box.value];w.checked=box.checked?[...w.checked,x]:w.checked.filter(y=>y!==x);save();render()})
 return
 }
 el('panel').innerHTML='<div class="bar"><h2>Recipe box</h2><button class="primary" id="add">＋ New recipe</button></div><input id="search" placeholder="Search recipes or ingredients"><small id="target"></small><div id="results"></div>'
 el('target').textContent='Drag to a day or add to '+date(day%7).toLocaleDateString('en-US',{weekday:'long'})+(day>=7?' · side':' · main')
 el('search').value=query
 el('search').oninput=e=>{query=e.target.value;filter()}
 el('add').onclick=()=>edit()
 filter()
}
function filter(){
 el('results').innerHTML=data.recipes.map((r,i)=>[r.name,...r.ingredients].join(' ').toLowerCase().includes(query.toLowerCase())?`<div class="row recipe" draggable="true" data-recipe="${i}"><button class="plain" data-view="${i}">⠿  ${escapeText(r.name)}<small>${r.ingredients.length} ingredients</small></button><button data-pick="${i}">＋ Add</button></div>`:'').join('')||'No matching recipes'
}
function assign(i,id){
 const w=week()
 w.menu[i]=id
 delete w.batch[i];delete w.included[i]
 day=i%7
 for(let j=1;j<7;j++)if(!((i+j)%7 in w.menu)){day=(i+j)%7;break}
 save();render()
}
function view(id,from){
 const r=data.recipes[id],n=week().batch[from]||1
 card.innerHTML=`<button class="close" onclick="card.close()">×</button><h2>${escapeText(r.name)}</h2><h3>Ingredients · ${n}×</h3><ul>${groceries(Array(n).fill(r)).map(x=>'<li>'+escapeText(x)+'</li>').join('')}</ul><p style="white-space:pre-wrap">${escapeText(r.method||'')}</p><button id="revise">Edit original recipe</button>`
 el('revise').onclick=()=>{card.close();edit(id)}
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
 else if('remove'in a){day=a.remove%7;delete w.menu[a.remove];delete w.included[a.remove];delete w.batch[a.remove];save()}
 else if('pick'in a){assign(day,+a.pick);if(innerWidth<761)el('title').scrollIntoView();return}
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
 return drag?.recipe!=null?e.target.closest('[data-slot]'):drag?.meal!=null?e.target.closest(shopping?'#book':'#shop'):null
}
function clearDrop(){document.querySelector('.over')?.classList.remove('over')}
content.ondragover=e=>{
 clearDrop()
 const dest=destination(e)
 if(dest){e.preventDefault();dest.classList.add('over')}
}
content.ondragend=()=>{clearDrop();drag=null}
content.ondrop=e=>{
 const dest=destination(e)
 if(!dest)return
 e.preventDefault()
 if(drag.recipe!=null)assign(+dest.dataset.slot,+drag.recipe)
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
render()
