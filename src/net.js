// Client side of the relay: lobby, messages, ping and automatic reconnection.
// "192.168.1.5", "192.168.1.5:8080", "https://game.example.com" -> { ws, http } or null
export function address(t) { const m = /^(?:(https?|wss?):\/\/)?([\w.-]+)(?::(\d+))?\/?$/i.exec((t || '').trim()); if (!m) return null; const [, sch, host, port] = m, lan = /^[\d.]+$/.test(host) || host === 'localhost' || host.endsWith('.local'), tls = sch ? /^(https|wss)$/i.test(sch) : !lan && !port, at = host + (port ? ':' + port : lan ? ':8080' : ''); return { ws: `${tls ? 'wss' : 'ws'}://${at}/ws`, http: `${tls ? 'https' : 'http'}://${at}/` }; }
export class Net {
  constructor(on) { this.on = on; this.ws = null; this.code = ''; this.token = ''; this.want = false; this.ping = 0; this.you = 0; this.auth = 0; this.peerOn = false; }
  url() { if (this.server) return address(this.server).ws; const q = new URLSearchParams(location.search).get('server'), s = q || import.meta.env?.VITE_SERVER; if (s && /^wss?:\/\//.test(s)) return s; return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`; }
  open(first) {
    return new Promise((ok, no) => {
      let done = false; const ws = this.ws = new WebSocket(this.url()); const to = setTimeout(() => ws.close(), 7000);
      ws.onopen = () => { clearTimeout(to); done = true; this.tries = 0; ws.send(JSON.stringify(first)); clearInterval(this.pi); this.pi = setInterval(() => this.raw({ t: 'ping', at: performance.now() }), 2000); ok(); };
      ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'pong') this.ping = Math.round(performance.now() - m.at); else { if (m.t === 'token') this.token = m.token; if (m.t === 'room') { this.code = m.code; this.you = m.you; this.auth = m.auth; this.peerOn = !!m.players[1 - m.you]?.on; try { sessionStorage.setItem('szt-room', JSON.stringify({ code: this.code, token: this.token })); } catch { /* storage off */ } } if (m.t === 'peer') { this.auth = m.auth; this.peerOn = m.on; } if (m.t === 'err' && m.e === 'none') this.want = false; this.on(m); } };
      ws.onclose = () => { clearTimeout(to); clearInterval(this.pi); if (!done) no(Error('net')); if (this.ws !== ws) return; if (this.want && this.code) { this.on({ t: 'lost' }); this.retry(); } };
    });
  }
  retry() { this.tries = (this.tries || 0) + 1; if (this.tries > 40) { this.on({ t: 'dead' }); return; } setTimeout(() => { if (this.want) this.open({ t: 'join', code: this.code, token: this.token, name: this.name }).catch(() => {}); }, Math.min(5000, 400 * this.tries)); }
  async create(name) { this.close(); this.name = name; this.want = true; await this.open({ t: 'create', name }); }
  async join(code, name) { this.close(); this.name = name; this.want = true; let token; try { const s = JSON.parse(sessionStorage.getItem('szt-room')); if (s?.code === code) token = s.token; } catch { /* none */ } await this.open({ t: 'join', code, name, token }); }
  raw(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); } send(d) { this.raw({ t: 'm', d }); }
  close() { this.want = false; this.raw({ t: 'leave' }); clearInterval(this.pi); const w = this.ws; this.ws = null; this.code = ''; w?.close(); }
}
