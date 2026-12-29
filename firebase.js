// Optional Firebase web configuration. See README.
const config={
 apiKey: "AIzaSyCsr7LxzcXOyAjjghtnZNYciIdSf6w5yfw",
 authDomain: "meal-planner-e97cd.firebaseapp.com",
 projectId: "meal-planner-e97cd",
 storageBucket: "meal-planner-e97cd.firebasestorage.app",
 messagingSenderId: "696024035912",
 appId: "1:696024035912:web:a8007f885bb4cef0bade7d"
}
async function connect(){
 const base='https://www.gstatic.com/firebasejs/13.5.1/firebase-'
 const [app,auth,db]=await Promise.all(['app','auth','firestore'].map(x=>import(base+x+'.js')))
 const instance=app.initializeApp(config)
 const session=auth.getAuth(instance)
 await session.authStateReady()
 const user=session.currentUser||(await auth.signInWithPopup(session,new auth.GoogleAuthProvider())).user
 const ref=db.doc(db.getFirestore(instance),'menus',user.uid)
 const snapshot=await db.getDocFromServer(ref)
 return {saved:snapshot.data()?.data,write:data=>db.setDoc(ref,{data}),logout:()=>auth.signOut(session)}
}
