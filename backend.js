import { firebaseConfig } from './firebase-config.js';

export const configured = !!(firebaseConfig?.apiKey && firebaseConfig?.projectId && firebaseConfig?.appId);
export const localDemo = !configured && ['localhost','127.0.0.1','::1','[::1]'].includes(location.hostname);

export const NORMAL_PHOTOS = 4;
export const SPECIAL_PHOTOS = 12;
// Larger deliveries use at most four small photo-pack documents, preserving
// the same atomic send and security-rule access-call budget as a normal letter.
const PACK_SIZE = 3;
export function planPhotos(photos){
  if(photos.length>SPECIAL_PHOTOS)throw Error('Too many photos.');
  if(photos.length<=NORMAL_PHOTOS)return {ids:photos.map((_,i)=>String(i)),packs:[]};
  const packs=[],ids=[];
  for(let start=0;start<photos.length;start+=PACK_SIZE){
    const key='g'+packs.length,images=photos.slice(start,start+PACK_SIZE);
    packs.push({key,images});ids.push(...images.map((_,i)=>key+'-'+i));
  }
  return {ids,packs};
}
function packReference(id){
  const match=/^(g[0-3])-([0-2])$/.exec(id);
  return match?{key:match[1],index:Number(match[2])}:null;
}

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
      async send(input,photos){const id=crypto.randomUUID(),{ids}=planPhotos(photos);update(data=>{data.letters.push({...input,id,photoIds:ids,sentAt:Date.now(),readAt:null});photos.forEach((p,i)=>data.photos[id+'/'+ids[i]]=p);});return id;},
      async open(letter){if(letter.recipientId===uid&&!letter.readAt)update(data=>{const found=data.letters.find(l=>l.id===letter.id);if(found&&!found.readAt)found.readAt=Date.now();});},
      async photo(letter,id){return demoData().photos[letter.id+'/'+id]||null;},
      async photos(letter){const data=demoData();return (letter.photoIds||[]).map(id=>data.photos[letter.id+'/'+id]||null);}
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
      const {ids:photoIds,packs}=planPhotos(photos);
      const batch=writeBatch(db),bytes=p=>Bytes.fromBase64String(p.split(',')[1]);
      batch.set(letterRef,{...input,photoIds,sentAt:serverTimestamp(),readAt:null});
      if(packs.length)packs.forEach(pack=>batch.set(doc(letterRef,'photoPacks',pack.key),{images:pack.images.map(bytes)}));
      else photos.forEach((p,i)=>batch.set(doc(letterRef,'photos',photoIds[i]),{image:bytes(p)}));
      await batch.commit();
      return letterRef.id;
    },
    async open(letter){
      if(letter.recipientId!==auth.currentUser?.uid||letter.readAt)return;
      const ref=doc(db,'letters',letter.id);
      await runTransaction(db,async tx=>{const s=await tx.get(ref);if(s.exists()&&!s.data().readAt)tx.update(ref,{readAt:serverTimestamp()});});
    },
    async photo(letter,id){return (await this.photos({...letter,photoIds:[id]}))[0];},
    async photos(letter){
      // Read each pack only once per open or export, not once per picture.
      const pendingPacks=new Map();
      return Promise.all((letter.photoIds||[]).map(async id=>{
        const pack=packReference(id);
        try{
          let bytes;
          if(pack){
            if(!pendingPacks.has(pack.key))pendingPacks.set(pack.key,getDocFromServer(doc(db,'letters',letter.id,'photoPacks',pack.key)));
            const snapshot=await pendingPacks.get(pack.key);
            bytes=snapshot.exists()?snapshot.data().images?.[pack.index]:null;
          }else{
            const snapshot=await getDocFromServer(doc(db,'letters',letter.id,'photos',id));
            bytes=snapshot.exists()?snapshot.data().image:null;
          }
          return bytes?'data:image/jpeg;base64,'+bytes.toBase64():null;
        }catch{return null;}
      }));
    }
  };
}
