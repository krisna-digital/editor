/* Klien GitHub REST API: baca data.json dan commit banyak file sekaligus (satu commit)
 * lewat Git Data API (blobs -> tree -> commit -> ref). */
window.ED = window.ED || {};

ED.GitHub = (() => {
  const API = 'https://api.github.com';

  class GitHub {
    constructor(cfg) {
      this.owner = cfg.owner;
      this.repo = cfg.repo;
      this.branch = cfg.branch || 'main';
      this.token = cfg.token || '';
    }

    async req(path, opts = {}) {
      const headers = {
        Accept: opts.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28'
      };
      if (this.token) headers.Authorization = `Bearer ${this.token}`;
      if (opts.body) headers['Content-Type'] = 'application/json';
      const res = await fetch(API + path, {
        method: opts.method || 'GET',
        headers,
        cache: 'no-store',
        body: opts.body ? JSON.stringify(opts.body) : undefined
      });
      if (!res.ok) {
        let msg = res.statusText;
        try { msg = (await res.json()).message || msg; } catch (e) { /* abaikan */ }
        const err = new Error(`GitHub ${res.status}: ${msg}`);
        err.status = res.status;
        throw err;
      }
      if (res.status === 204) return null;
      return opts.raw ? res.text() : res.json();
    }

    get base() { return `/repos/${this.owner}/${this.repo}`; }

    /** Ambil data.json (teks mentah) dari branch. */
    async readDataJson() {
      return this.req(`${this.base}/contents/data.json?ref=${encodeURIComponent(this.branch)}`, { raw: true });
    }

    /** Daftar path file yang sudah ada di branch (rekursif). */
    async listFiles() {
      const ref = await this.req(`${this.base}/git/ref/heads/${encodeURIComponent(this.branch)}`);
      const commit = await this.req(`${this.base}/git/commits/${ref.object.sha}`);
      const tree = await this.req(`${this.base}/git/trees/${commit.tree.sha}?recursive=1`);
      return tree.tree.filter((t) => t.type === 'blob').map((t) => t.path);
    }

    /**
     * Commit satu atau lebih perubahan sekaligus.
     * files: [{ path, blob?: Blob, text?: string }]  -> dibuat/diganti
     * deletes: [path]                                -> dihapus
     */
    async commit({ message, files = [], deletes = [], onProgress = () => {} }) {
      const ref = await this.req(`${this.base}/git/ref/heads/${encodeURIComponent(this.branch)}`);
      const parentSha = ref.object.sha;
      const parent = await this.req(`${this.base}/git/commits/${parentSha}`);

      const entries = [];
      let done = 0;
      for (const f of files) {
        onProgress(`Mengunggah ${++done}/${files.length}: ${f.path}`);
        const body = f.blob
          ? { content: await toBase64(f.blob), encoding: 'base64' }
          : { content: f.text, encoding: 'utf-8' };
        const blob = await this.req(`${this.base}/git/blobs`, { method: 'POST', body });
        entries.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
      }
      deletes.forEach((p) => entries.push({ path: p, mode: '100644', type: 'blob', sha: null }));

      onProgress('Membuat commit...');
      const tree = await this.req(`${this.base}/git/trees`, { method: 'POST', body: { base_tree: parent.tree.sha, tree: entries } });
      const commit = await this.req(`${this.base}/git/commits`, { method: 'POST', body: { message, tree: tree.sha, parents: [parentSha] } });
      await this.req(`${this.base}/git/refs/heads/${encodeURIComponent(this.branch)}`, { method: 'PATCH', body: { sha: commit.sha } });
      return commit;
    }

    /** Cek token & akses tulis ke repo. */
    async checkAccess() {
      const r = await this.req(this.base);
      return { fullName: r.full_name, canPush: !!(r.permissions && r.permissions.push), private: r.private };
    }
  }

  function toBase64(blob) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result).split(',')[1] || '');
      fr.onerror = () => reject(fr.error);
      fr.readAsDataURL(blob);
    });
  }

  return GitHub;
})();
