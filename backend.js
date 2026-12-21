import { firebaseConfig } from './firebase-config.js';

export const configured = !!(firebaseConfig?.apiKey && firebaseConfig?.projectId && firebaseConfig?.appId);
export const localDemo = !configured && ['localhost','127.0.0.1','::1','[::1]'].includes(location.hostname);

const demoMembers = [{id:'sunny', name:'Sunny', timeZone:'America/Chicago'}, {id:'poppy', name:'Poppy', timeZone:'Australia/Perth'}];
const demoKey = 'little-letter-club-demo-v1';
function demoData(){
  try {const saved=localStorage.getItem(demoKey); if(saved) return JSON.parse(saved);} catch {}
  return {letters:[
    {id:'sample-1',senderId:'poppy',recipientId:'sunny',title:'A little sunshine in the post!',body:'Dear Sunny,\n\nI hope this letter finds you with a big smile! Today I saw a butterfly in the garden and thought of you. I can’t wait to tell you all about my summer adventures.\n\nP.S. What is your favourite thing about winter?\n\nLots of love, Poppy',paper:'berry',stamp:'butterfly',stickers:['🌸','🦋','💗'],photoIds:[],sentAt:Date.now()-3600000,readAt:null},
    {id:'sample-2',senderId:'sunny',recipientId:'poppy',title:'Hello from across the world',body:'Dear Poppy,\n\nThis little club is just for us. I hope we fill it with stories, silly jokes and little memories!\n\nLove, Sunny',paper:'sunshine',stamp:'globe',stickers:['✨','🌈'],photoIds:[],sentAt:Date.now()-86400000,readAt:Date.now()-43200000}],photos:{}};
}
export async function createBackend(){
  if(localDemo){
    let uid = sessionStorage.getItem('letter-demo-user') || 'sunny';
    let onUser = ()=>{}, onLetters=()=>{};
    const notify=()=>{const data=demoData(); onLetters(data.letters.sort((a,b)=>b.sentAt-a.sentAt));};
    const update=fn=>{const data=demoData(); fn(data);localStorage.setItem(demoKey,JSON.stringify(data));notify();};
    const onStorage=e=>{if(e.key===demoKey)notify();};
    addEventListener('storage',onStorage);
    return {
      demo:true, watchAuth(cb){onUser=cb;cb(uid?{uid}:null);return ()=>{};},
      async signInDemo(id){uid=id;sessionStorage.setItem('letter-demo-user',id);onUser({uid:id});},
      async signOut(){uid=null;sessionStorage.removeItem('letter-demo-user');onUser(null);},
      async members(){return demoMembers;}, watchLetters(cb){onLetters=cb;notify();return()=>{onLetters=()=>{};};},
      async send(input,photos){const id=crypto.randomUUID(); update(data=>{data.letters.push({...input,id,photoIds:photos.map((_,i)=>String(i)),sentAt:Date.now(),readAt:null});photos.forEach((p,i)=>data.photos[id+'/'+i]=p);});return id;},
      async open(letter){if(letter.recipientId===uid&&!letter.readAt)update(data=>{const found=data.letters.find(l=>l.id===letter.id);if(found&&!found.readAt)found.readAt=Date.now();});},
      async photo(letter,id){return demoData().photos[letter.id+'/'+id]||null;}
    };
  }
  if(!configured) throw new Error('This club is not connected yet. Ask the organiser to finish Firebase setup.');
  const base='https://www.gstatic.com/firebasejs/13.5.1/';
  const [appSDK,authSDK,dbSDK]=await Promise.all([
    import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-firestore.js')
  ]);
  const app=appSDK.initializeApp(firebaseConfig);
  const auth=authSDK.getAuth(app);
  const db=dbSDK.initializeFirestore(app,{localCache:dbSDK.memoryLocalCache()});
  const {collection,doc,getDocFromServer,getDocsFromServer,onSnapshot,query,orderBy,writeBatch,serverTimestamp,Bytes,runTransaction}=dbSDK;
  function mapLetter(s){
    const d=s.data();
    return {...d,id:s.id,sentAt:d.sentAt?.toMillis?.()||Date.now(),readAt:d.readAt?.toMillis?.()||null,pending:s.metadata.hasPendingWrites};
  }
  return {
    demo:false,
    watchAuth(cb){return authSDK.onAuthStateChanged(auth,cb);},
    async signIn(email,password){await authSDK.signInWithEmailAndPassword(auth,email,password);},
    async signOut(){await authSDK.signOut(auth);},
    async reset(email){await authSDK.sendPasswordResetEmail(auth,email);},
    async members(){
      if(!auth.currentUser)throw Error('Please sign in.');
      const self=await getDocFromServer(doc(db,'members',auth.currentUser.uid));
      if(!self.exists())throw Error('This account has not been invited.');
      const snapshots=await getDocsFromServer(collection(db,'members'));
      return snapshots.docs.map(s=>({...s.data(),id:s.id}));
    },
    watchLetters(cb,fail){return onSnapshot(query(collection(db,'letters'),orderBy('sentAt','desc')),{includeMetadataChanges:true},s=>cb(s.docs.map(mapLetter),s.metadata.fromCache),fail);},
    async send(input,photos){
      const letterRef=doc(collection(db,'letters'));
      const photoIds=photos.map((_,i)=>String(i));
      const batch=writeBatch(db);
      batch.set(letterRef,{...input,photoIds,sentAt:serverTimestamp(),readAt:null});
      photos.forEach((p,i)=>batch.set(doc(letterRef,'photos',photoIds[i]),{image:Bytes.fromBase64String(p.split(',')[1])}));
      await batch.commit();
      return letterRef.id;
    },
    async open(letter){
      if(letter.recipientId!==auth.currentUser?.uid||letter.readAt)return;
      const ref=doc(db,'letters',letter.id);
      await runTransaction(db,async tx=>{const s=await tx.get(ref);if(s.exists()&&!s.data().readAt)tx.update(ref,{readAt:serverTimestamp()});});
    },
    async photo(letter,id){
      const snapshot=await getDocFromServer(doc(db,'letters',letter.id,'photos',id));
      if(!snapshot.exists())return null;
      return 'data:image/jpeg;base64,'+snapshot.data().image.toBase64();
    }
  };
}
