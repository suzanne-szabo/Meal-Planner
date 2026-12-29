// Optional Firebase web configuration. See README.
const config={
 apiKey: "AIzaSyCsr7LxzcXOyAjjghtnZNYciIdSf6w5yfw",
 authDomain: "meal-planner-e97cd.firebaseapp.com",
 projectId: "meal-planner-e97cd",
 storageBucket: "meal-planner-e97cd.firebasestorage.app",
 messagingSenderId: "696024035912",
 appId: "1:696024035912:web:a8007f885bb4cef0bade7d"
}
// Merge independent shopping changes. Never guess which conflicting recipe array to keep.
function reconcile(base,local,remote){
 const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y)
 if(same(local,remote)||same(remote,base))return local
 if(same(local,base))return remote
 const record=x=>x&&typeof x==='object'&&!Array.isArray(x)
 if(record(local)&&record(remote)&&(record(base)||base===undefined)){
  const result={}
  for(const k of new Set([...Object.keys(local),...Object.keys(remote)])){
   const value=reconcile(base?.[k],local[k],remote[k])
   if(value!==undefined)result[k]=value
  }
  return result
 }
 throw new Error('conflict')
}
async function connect(auto){
 const base='https://www.gstatic.com/firebasejs/13.5.1/firebase-'
 const [app,auth,db]=await Promise.all(['app','auth','firestore'].map(x=>import(base+x+'.js')))
 const instance=app.initializeApp(config)
 const session=auth.getAuth(instance)
 await session.authStateReady()
 if(auto&&!session.currentUser)throw Error('Sign in again')
 const user=session.currentUser||(await auth.signInWithPopup(session,new auth.GoogleAuthProvider())).user
 const store=db.getFirestore(instance)
 const ref=db.doc(store,'menus',user.uid)
 const snapshot=await db.getDocFromServer(ref)
 return {
  saved:snapshot.data()?.data,
  watch:(receive,fail)=>db.onSnapshot(ref,{includeMetadataChanges:true},s=>{
   if(!s.metadata.hasPendingWrites&&!s.metadata.fromCache)receive(s.data()?.data)
  },fail),
  write:(previous,value)=>db.runTransaction(store,async tx=>{
   const current=(await tx.get(ref)).data()?.data
   const merged=current===previous?value:JSON.stringify(reconcile(
    previous&&JSON.parse(previous),JSON.parse(value),current&&JSON.parse(current)))
   tx.set(ref,{data:merged})
   return merged
  }),
  logout:()=>auth.signOut(session)
 }
}
