// 체험 모드용 저장소. 메모리에만 두고 새로고침하면 사라진다.
// Firebase 저장소와 같은 모양(subscribe/add/update/remove)이라 화면 코드는 둘을 구분하지 않는다.

// initial: { 컬렉션 이름: [{ id, ...문서 }] } (체험 모드 샘플 데이터)
export function createMemoryBackend(initial = {}) {
  const data = new Map(); // 컬렉션 이름 → Map(id → 문서)
  const subs = new Map(); // 컬렉션 이름 → Set(콜백)
  let seq = 0;
  for (const [name, rows] of Object.entries(initial)) {
    data.set(name, new Map(rows.map(({ id, ...doc }) => [id, structuredClone(doc)])));
  }

  const rows = (name) => [...(data.get(name) ?? new Map()).entries()].map(([id, d]) => ({ id, ...structuredClone(d) }));
  const notify = (name) => { for (const cb of subs.get(name) ?? []) cb(rows(name)); };
  const table = (name) => { if (!data.has(name)) data.set(name, new Map()); return data.get(name); };

  return {
    kind: 'memory',
    subscribe(name, cb) {
      if (!subs.has(name)) subs.set(name, new Set());
      subs.get(name).add(cb);
      cb(rows(name));
      return () => subs.get(name).delete(cb);
    },
    async add(name, doc) {
      const id = `m${++seq}`;
      table(name).set(id, structuredClone(doc));
      notify(name);
      return id;
    },
    async update(name, id, patch) {
      const t = table(name);
      if (t.has(id)) t.set(id, { ...t.get(id), ...structuredClone(patch) });
      notify(name);
    },
    async remove(name, id) {
      table(name).delete(id);
      notify(name);
    },
  };
}
