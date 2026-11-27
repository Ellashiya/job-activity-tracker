// Firebase(구글 로그인 + Firestore) 저장소. 브라우저에서만 쓴다.
// 기록 위치: users/{로그인한 사람의 uid}/{activities|logs|apps}/{문서}
// 보안 규칙(firestore.rules)이 본인 uid 경로만 읽고 쓰게 막는다.

const V = '11.0.2';
const BASE = `https://www.gstatic.com/firebasejs/${V}`;

export async function createFirebase(config) {
  const [{ initializeApp }, authMod, fs] = await Promise.all([
    import(`${BASE}/firebase-app.js`),
    import(`${BASE}/firebase-auth.js`),
    import(`${BASE}/firebase-firestore.js`),
  ]);
  const app = initializeApp(config);
  const auth = authMod.getAuth(app);

  let db;
  try {
    // 오프라인에서도 기록하고, 연결되면 자동으로 올린다
    db = fs.initializeFirestore(app, {
      localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
    });
  } catch {
    db = fs.getFirestore(app);
  }

  async function signIn() {
    const provider = new authMod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await authMod.signInWithPopup(auth, provider);
    } catch (e) {
      if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') {
        await authMod.signInWithRedirect(auth, provider);
        return;
      }
      throw e;
    }
  }

  // 로그아웃할 때 이 기기에 남은 기록 사본(IndexedDB)도 지운다 (공용 PC 대비)
  async function signOutAndClear() {
    await authMod.signOut(auth);
    try {
      await fs.terminate(db);
      await fs.clearIndexedDbPersistence(db);
    } catch { /* 지우지 못해도 로그아웃은 된 상태 */ }
  }

  function backendFor(uid) {
    const col = (name) => fs.collection(db, 'users', uid, name);
    return {
      kind: 'firebase',
      subscribe(name, cb, onError) {
        return fs.onSnapshot(col(name), (snap) => {
          cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        }, onError);
      },
      // 화면 코드는 이 약속(Promise)을 기다리지 않는다. 오프라인이어도 화면은 로컬 사본으로 바로 바뀐다
      add(name, doc) { return fs.addDoc(col(name), doc).then((ref) => ref.id); },
      update(name, id, patch) { return fs.updateDoc(fs.doc(col(name), id), patch); },
      remove(name, id) { return fs.deleteDoc(fs.doc(col(name), id)); },
    };
  }

  return {
    onUser: (cb) => authMod.onAuthStateChanged(auth, cb),
    signIn,
    signOut: signOutAndClear,
    backendFor,
  };
}
