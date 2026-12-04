const kv = {
  db: null,
  open() {
    if (this.db) return this.db;
    this.db = new Promise((resolve, reject) => {
      const request = indexedDB.open('musicplayer', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('kv');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return this.db;
  },
  async tx(mode, callback) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('kv', mode);
      const query = callback(transaction.objectStore('kv'));
      transaction.oncomplete = () => resolve(query && query.result);
      transaction.onerror = () => reject(transaction.error);
    });
  },
  get(key) {
    return this.tx('readonly', store => store.get(key)).catch(() => null);
  },
  set(key, val) {
    return this.tx('readwrite', store => store.put(val, key)).catch(() => null);
  },
  del(key) {
    return this.tx('readwrite', store => store.delete(key)).catch(() => null);
  },
  keys() {
    return this.tx('readonly', store => store.getAllKeys()).catch(() => []);
  }
};

export default kv;

