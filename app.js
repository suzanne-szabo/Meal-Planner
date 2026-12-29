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
 const w=week(),items=groceries(Object.values(w.menu).map(i=>data.recipes[i]))
 const fmt=i=>date(i).toLocaleDateString('en-US',{month:'short',day:'numeric'})
 el('range').textContent=fmt(0)+' – '+fmt(6)+', '+date(6).getFullYear()
 el('title').textContent=shopping?'Shopping list':'This week’s menu'
 if(offset&&!shopping)el('title').textContent='Weekly menu'
 plan.className=shopping?'':'active';shop.className=shopping?'active':''
 shop.textContent='Shopping list · '+items.length
 if(shopping){
 const groups=Object.groupBy(items,aisle)
 content.innerHTML='<article class="list"><h2>'+items.filter(x=>!w.checked.includes(x)).length+' items left</h2>'+(!items.length?'<p>Choose a dinner in Weekly menu to start your list.</p>':'')+Object.entries(groups).map(([group,lines])=>'<h3>'+group+'</h3>'+lines.map(x=>'<label class="row"><input type="checkbox" value="'+items.indexOf(x)+'" '+(w.checked.includes(x)?'checked':'')+'><span>'+escapeText(x)+'</span></label>').join('')).join('')+'</article>'
 content.querySelectorAll('input').forEach(box=>box.onchange=()=>{const x=items[box.value];w.checked=box.checked?[...w.checked,x]:w.checked.filter(y=>y!==x);save();render()})
 return
 }
 content.innerHTML='<article><div class="bar"><h2>Dinners</h2><small>'+Object.keys(w.menu).length+' of 7 planned</small></div>'+Array.from({length:7},(_,i)=>'<div class="row '+(day===i?'selected':'')+'"><b>'+date(i).toLocaleDateString('en-US',{weekday:'short'})+' '+date(i).getDate()+'</b><button class="plain" data-day="'+i+'">'+(data.recipes[w.menu[i]]?escapeText(data.recipes[w.menu[i]].name):'＋ Choose dinner')+'</button>'+(i in w.menu?'<button aria-label="Remove dinner" data-remove="'+i+'">×</button>':'')+'</div>').join('')+'</article><article id="book"><div class="bar"><h2>Recipes</h2><button class="primary" id="add">＋ New recipe</button></div><input id="search" placeholder="Search recipes or ingredients"><p id="target"></p><div id="results"></div></article>'
 el('target').textContent='Add to '+date(day).toLocaleDateString('en-US',{weekday:'long'})
 el('search').value=query
 el('search').oninput=e=>{query=e.target.value;filter()}
 el('add').onclick=()=>edit()
 filter()
}
function filter(){
 el('results').innerHTML=data.recipes.map((r,i)=>[r.name,...r.ingredients].join(' ').toLowerCase().includes(query.toLowerCase())?'<div class="row"><button class="plain" data-edit="'+i+'">'+escapeText(r.name)+'</button><button data-pick="'+i+'">＋ Add</button></div>':'').join('')||'No matching recipes'
}
content.onclick=e=>{
 const a=e.target.dataset,w=week()
 if('edit'in a)return edit(+a.edit)
 if('day'in a)day=+a.day
 else if('remove'in a){day=+a.remove;delete w.menu[day];save()}
 else if('pick'in a){w.menu[day]=+a.pick;save();for(let j=1;j<7;j++)if(!((day+j)%7 in w.menu)){day=(day+j)%7;break}}
 else return
 render()
 if('day'in a)el('book').scrollIntoView({block:'nearest'})
 if('pick'in a&&innerWidth<761)el('title').scrollIntoView()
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
plan.onclick=()=>{shopping=false;render()}
shop.onclick=()=>{shopping=true;render()}
prev.onclick=()=>{offset--;render()}
next.onclick=()=>{offset++;render()}
today.onclick=()=>{offset=0;render()}
render()
