// Optional Firebase web configuration. See README.
const config=null
async function connect(){
 const base='https://www.gstatic.com/firebasejs/11.10.0/firebase-'
 const [app,auth,db]=await Promise.all(['app','auth','firestore'].map(x=>import(base+x+'.js')))
 const instance=app.initializeApp(config)
 const session=auth.getAuth(instance)
 await session.authStateReady()
 const user=session.currentUser||(await auth.signInWithPopup(session,new auth.GoogleAuthProvider())).user
 const ref=db.doc(db.getFirestore(instance),'menus',user.uid)
 const snapshot=await db.getDocFromServer(ref)
 return {saved:snapshot.data()?.data,write:data=>db.setDoc(ref,{data}),logout:()=>auth.signOut(session)}
}
