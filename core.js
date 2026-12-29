function groceries(recipes,keys){
 const totals=new Map()
 for(const recipe of recipes) for(let line of recipe.ingredients){
  const fractions={'½':'1/2','¼':'1/4','¾':'3/4','⅓':'1/3','⅔':'2/3','⅛':'1/8','⅜':'3/8','⅝':'5/8','⅞':'7/8'}
  line=line.replace(/[½¼¾⅓⅔⅛⅜⅝⅞]/g,x=>' '+fractions[x]+' ').replace(/^(\d+)(g|kg|ml|oz|lb)\b/i,'$1 $2').trim().replace(/\s+/g,' ')
  if(!line)continue
  const match=line.match(/^(?:(\d+) )?(\d+(?:\.\d+)?)(?:\/(\d+))? (.+)$/)
  const name=match?match[4]:line
  const key=(match?'q':'s')+name.toLowerCase()
  const item=totals.get(key)||{name,count:0}
  item.count+=match?Number(match[1]||0)+Number(match[2])/Number(match[3]||1):1
  totals.set(key,item)
 }
 if(keys)keys.push(...totals.keys())
 return [...totals].map(([key,{name,count}])=>key.startsWith('q')?Number(count.toFixed(3))+' '+name:name+(count>1?' × '+count:''))
}
function parseRecipe(html){
 const doc=new DOMParser().parseFromString(html,'text/html')
 function find(o){
  if(!o||typeof o!=='object')return
  if([o['@type']].flat().includes('Recipe')&&Array.isArray(o.recipeIngredient))return o
  for(const child of Object.values(o)){
   const result=find(child)
   if(result)return result
  }
 }
 function steps(o){
  if(Array.isArray(o))return o.map(steps).join('\n')
  return typeof o==='string'?o:o?.text||stepsOrEmpty(o?.itemListElement)
 }
 function stepsOrEmpty(list){return list?steps(list):''}
 for(const tag of doc.querySelectorAll('script[type="application/ld+json"]')){
  try{
   const r=find(JSON.parse(tag.textContent))
   if(r)return {name:r.name||'',ingredients:r.recipeIngredient,method:steps(r.recipeInstructions)}
  }catch{}
 }
 throw Error('No structured recipe found. Paste the ingredients below to add it manually.')
}
