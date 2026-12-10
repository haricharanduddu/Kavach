import { logger } from '../utils/logger.js';

export class SupabaseRestClient {
  constructor({ url, key, fetchImpl = globalThis.fetch } = {}) {
    this.url = (url || '').replace(/\/+$/, '');
    this.key = key || '';
    this.fetchImpl = fetchImpl;
  }

  isConfigured() {
    return Boolean(this.url && this.key);
  }

  async upsert(table, row) {
    if (!this.isConfigured()) return { ok: false, skipped: true };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await this.fetchImpl(`${this.url}/rest/v1/${table}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: this.key,
          Authorization: `Bearer ${this.key}`,
          Prefer: 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify(row),
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!res.ok) {
        const msg = await res.text().catch(() => '');
        logger.warn('Supabase upsert warning', { table, status: res.status, detail: msg.slice(0, 120) });
        return { ok: false, status: res.status };
      }
      return { ok: true };
    } catch (err) {
      clearTimeout(timer);
      logger.warn('Supabase unreachable, keeping in-memory state', { table, error: err.message });
      return { ok: false, error: err.message };
    }
  }

  async select(table, query = 'select=*&limit=50') {
    if (!this.isConfigured()) return { ok: false, rows: [] };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await this.fetchImpl(`${this.url}/rest/v1/${table}?${query}`, {
        headers: {
          apikey: this.key,
          Authorization: `Bearer ${this.key}`
        },
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!res.ok) return { ok: false, rows: [] };
      const rows = await res.json();
      return { ok: true, rows: Array.isArray(rows) ? rows : [] };
    } catch {
      clearTimeout(timer);
      return { ok: false, rows: [] };
    }
  }

  async checkHealth() {
    if (!this.isConfigured()) return { configured: false, reachable: false };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const res = await this.fetchImpl(`${this.url}/rest/v1/reports?select=id&limit=1`, {
        headers: {
          apikey: this.key,
          Authorization: `Bearer ${this.key}`
        },
        signal: controller.signal
      });
      clearTimeout(timer);
      return {
        configured: true,
        url: this.url,
        reachable: true,
        tablesReady: res.ok,
        httpStatus: res.status
      };
    } catch (err) {
      clearTimeout(timer);
      return {
        configured: true,
        url: this.url,
        reachable: false,
        tablesReady: false,
        error: err.message
      };
    }
  }
}
