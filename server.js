'use strict';
/**
 * Janam Foundation — standalone website + backend + admin.
 * Zero external dependencies: Node.js >= 18 built-in modules only.
 * Run: npm start   (PORT env or 3000)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const MAX_BODY = 1024 * 1024; // 1 MB

/* ---------------- password hashing (scrypt + salt) ---------------- */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}
function verifyPassword(password, salt, expectedHash) {
  try {
    const hash = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(expectedHash, 'hex');
    return hash.length === expected.length && crypto.timingSafeEqual(hash, expected);
  } catch { return false; }
}
function uid(prefix) { return prefix + '-' + crypto.randomBytes(6).toString('hex'); }
function nowISO() { return new Date().toISOString(); }
function cleanStr(v, max = 500) { return String(v == null ? '' : v).trim().slice(0, max); }
function isEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }

/* ---------------- seed data ---------------- */
function seedDb() {
  // Admin password: set ADMIN_PASSWORD env var before first run, otherwise a
  // random one is generated and printed once to the server console.
  const generated = !process.env.ADMIN_PASSWORD;
  const adminPassword = process.env.ADMIN_PASSWORD || crypto.randomBytes(12).toString('base64url');
  if (generated) console.log('\n  Admin account created — username: admin  password: ' + adminPassword + '\n  Save it now; it will not be shown again. Change it in Admin -> Settings.\n');
  const adminPw = hashPassword(adminPassword);
  const samplePw = hashPassword('Sample@123');
  return {
    admin: { username: 'admin', salt: adminPw.salt, passwordHash: adminPw.hash },
    members: [
      {
        id: uid('m'), name: 'Sample Member One (sample)', email: 'sample1@example.com',
        phone: '+91 90000 00001', salt: samplePw.salt, passwordHash: samplePw.hash,
        status: 'Pending', createdAt: nowISO(), lastLogin: null, loginCount: 0,
      },
      {
        id: uid('m'), name: 'Sample Member Two (sample)', email: 'sample2@example.com',
        phone: '+91 90000 00002', salt: samplePw.salt, passwordHash: samplePw.hash,
        status: 'Pending', createdAt: nowISO(), lastLogin: null, loginCount: 0,
      },
    ],
    loginAttempts: [],
    content: {
      heroTitleTe: 'ప్రతి మనిషికీ సహాయం, ప్రతి కుటుంబానికీ ఆశ',
      heroTextTe: 'జనం ఫౌండేషన్ విద్య, ఆరోగ్యం మరియు ఆహార సహాయం ద్వారా అవసరంలో ఉన్నవారికి అండగా నిలుస్తుంది.',
      heroTitleEn: 'Help for every person, hope for every family',
      heroTextEn: 'Janam Foundation stands with people in need through education, healthcare and food relief.',
      aboutTe: '“జనం” అంటే ప్రజలు. మా ఫౌండేషన్ సమాజంలోని ప్రతి ఒక్కరి సంక్షేమం కోసం పనిచేస్తుంది — పిల్లల విద్య నుండి కుటుంబాల ఆరోగ్యం మరియు ఆహారం వరకు.',
      aboutEn: '"Janam" means people. Our foundation works for the welfare of everyone in the community — from children\'s education to family healthcare and food relief. We believe small, consistent help creates lasting change.',
      causes: [
        {
          key: 'education',
          titleEn: 'Education', descEn: 'School supplies, scholarships and learning support so every child can study and succeed.',
          titleTe: 'విద్య', descTe: 'ప్రతి పిల్లవాడు చదువుకుని విజయం సాధించేందుకు పాఠశాల సామగ్రి, స్కాలర్‌షిప్‌లు మరియు అభ్యాస సహాయం.',
        },
        {
          key: 'healthcare',
          titleEn: 'Healthcare', descEn: 'Health camps, medicine support and guidance so families can access timely care.',
          titleTe: 'ఆరోగ్యం', descTe: 'కుటుంబాలకు సకాలంలో వైద్యం అందేందుకు ఆరోగ్య శిబిరాలు, మందుల సహాయం మరియు మార్గదర్శనం.',
        },
        {
          key: 'food',
          titleEn: 'Food Relief', descEn: 'Nutritious meals and ration kits for families facing hardship.',
          titleTe: 'ఆహార సహాయం', descTe: 'కష్టాల్లో ఉన్న కుటుంబాలకు పోషకాహారం మరియు రేషన్ కిట్లు.',
        },
      ],
      contactEmail: 'info@example.org (placeholder — update in Admin → Website Content)',
      contactPhone: '+91 00000 00000 (placeholder)',
      contactAddress: 'Foundation office address (placeholder — update in Admin → Website Content)',
    },
    gallery: [
      { id: uid('g'), url: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=900&q=80', caption: 'Children learning with digital tools', category: 'Education' },
      { id: uid('g'), url: 'https://images.unsplash.com/photo-1497486751825-1233686d5d80?auto=format&fit=crop&w=900&q=80', caption: 'A classroom full of curiosity', category: 'Education' },
      { id: uid('g'), url: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=900&q=80', caption: 'Healthcare guidance for families', category: 'Healthcare' },
      { id: uid('g'), url: 'https://images.unsplash.com/photo-1584515933487-779824d29309?auto=format&fit=crop&w=900&q=80', caption: 'Health check-up camp', category: 'Healthcare' },
      { id: uid('g'), url: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=80', caption: 'Volunteers packing food relief kits', category: 'Food Relief' },
      { id: uid('g'), url: 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=900&q=80', caption: 'Smiles we work for', category: 'Food Relief' },
      { id: uid('g'), url: 'https://images.unsplash.com/photo-1469571486292-0ba58a3f068b?auto=format&fit=crop&w=900&q=80', caption: 'Community coming together', category: 'Education' },
    ],
    messages: [],
    pledges: [],
  };
}

let db;
function loadDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); return; }
    catch (e) { console.error('db.json unreadable, re-seeding:', e.message); }
  }
  db = seedDb();
  saveDb();
  console.log('Seeded new database at data/db.json');
}
function saveDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

/* ---------------- sessions (in-memory; restart = signed out) ---------------- */
const sessions = new Map(); // token -> { type: 'admin'|'member', id, expires }
function createSession(type, id) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { type, id, expires: Date.now() + SESSION_TTL_MS });
  return token;
}
function getSession(req) {
  const cookie = req.headers.cookie || '';
  const match = cookie.match(/(?:^|;\s*)jf_session=([a-f0-9]+)/);
  if (!match) return null;
  const s = sessions.get(match[1]);
  if (!s) return null;
  if (s.expires < Date.now()) { sessions.delete(match[1]); return null; }
  return { token: match[1], ...s };
}
function sessionCookie(token) {
  return `jf_session=${token}; HttpOnly; Path=/; Max-Age=${SESSION_TTL_MS / 1000}; SameSite=Lax`;
}
function clearCookie() { return 'jf_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax'; }

/* ---------------- http helpers ---------------- */
function sendJson(res, status, obj, extraHeaders = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Error('Body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}
function publicMember(m) {
  return {
    id: m.id, name: m.name, email: m.email, phone: m.phone || '',
    status: m.status, createdAt: m.createdAt, lastLogin: m.lastLogin, loginCount: m.loginCount || 0,
  };
}
function recordAttempt(email, memberId, success, reason) {
  db.loginAttempts.unshift({
    id: uid('la'), email, memberId: memberId || null,
    timestamp: nowISO(), success, reason,
  });
  db.loginAttempts = db.loginAttempts.slice(0, 1000);
  saveDb();
}
function requireAdmin(req, res) {
  const s = getSession(req);
  if (!s || s.type !== 'admin') { sendJson(res, 401, { error: 'Admin sign-in required.' }); return null; }
  return s;
}
function requireMember(req, res) {
  const s = getSession(req);
  if (!s || s.type !== 'member') { sendJson(res, 401, { error: 'Member sign-in required.' }); return null; }
  const member = db.members.find((m) => m.id === s.id);
  if (!member || member.status !== 'Approved') {
    sendJson(res, 403, { error: 'Your membership is not approved.' }); return null;
  }
  return member;
}

/* ---------------- API ---------------- */
async function handleApi(req, res, url) {
  const p = url.pathname;
  const method = req.method;
  let body = {};
  if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
    try { body = await readBody(req); }
    catch (e) { return sendJson(res, 400, { error: e.message }); }
  }

  /* ----- public ----- */
  if (p === '/api/content' && method === 'GET') return sendJson(res, 200, { content: db.content });
  if (p === '/api/gallery' && method === 'GET') return sendJson(res, 200, { gallery: db.gallery });

  if (p === '/api/register' && method === 'POST') {
    const name = cleanStr(body.name, 120);
    const email = cleanStr(body.email, 160).toLowerCase();
    const phone = cleanStr(body.phone, 30);
    const password = String(body.password || '');
    if (!name) return sendJson(res, 400, { error: 'Name is required.' });
    if (!isEmail(email)) return sendJson(res, 400, { error: 'A valid email is required.' });
    if (password.length < 8) return sendJson(res, 400, { error: 'Password must be at least 8 characters.' });
    if (db.members.some((m) => m.email === email)) {
      return sendJson(res, 409, { error: 'An account with this email already exists. Please sign in.' });
    }
    const pw = hashPassword(password);
    const member = {
      id: uid('m'), name, email, phone, salt: pw.salt, passwordHash: pw.hash,
      status: 'Pending', createdAt: nowISO(), lastLogin: null, loginCount: 0,
    };
    db.members.push(member); saveDb();
    return sendJson(res, 201, {
      message: 'Registration received. Your membership is Pending approval by the admin. You can sign in once approved.',
      member: publicMember(member),
    });
  }

  if (p === '/api/login' && method === 'POST') {
    const email = cleanStr(body.email, 160).toLowerCase();
    const password = String(body.password || '');
    const member = db.members.find((m) => m.email === email);
    if (!member) {
      recordAttempt(email, null, false, 'unknown_email');
      return sendJson(res, 401, { error: 'No account found with this email. Please register first.' });
    }
    if (!verifyPassword(password, member.salt, member.passwordHash)) {
      recordAttempt(email, member.id, false, 'wrong_password');
      return sendJson(res, 401, { error: 'Incorrect password.' });
    }
    if (member.status !== 'Approved') {
      const reason = member.status.toLowerCase(); // pending | rejected | suspended
      recordAttempt(email, member.id, false, reason);
      const messages = {
        Pending: 'Your membership is still Pending approval. Please wait for the admin to approve your account.',
        Rejected: 'Your membership request was Rejected. Please contact the foundation office.',
        Suspended: 'Your membership is Suspended. Please contact the foundation office.',
      };
      return sendJson(res, 403, { error: messages[member.status] || 'Your membership is not approved.', status: member.status });
    }
    member.lastLogin = nowISO();
    member.loginCount = (member.loginCount || 0) + 1;
    recordAttempt(email, member.id, true, 'success'); // also saves db
    const token = createSession('member', member.id);
    return sendJson(res, 200, { message: 'Welcome back!', member: publicMember(member) },
      { 'Set-Cookie': sessionCookie(token) });
  }

  if (p === '/api/logout' && method === 'POST') {
    const s = getSession(req);
    if (s) sessions.delete(s.token);
    return sendJson(res, 200, { message: 'Signed out.' }, { 'Set-Cookie': clearCookie() });
  }

  if (p === '/api/me' && method === 'GET') {
    const s = getSession(req);
    if (!s) return sendJson(res, 200, { user: null });
    if (s.type === 'admin') return sendJson(res, 200, { user: { type: 'admin', username: db.admin.username } });
    const member = db.members.find((m) => m.id === s.id);
    if (!member) return sendJson(res, 200, { user: null });
    return sendJson(res, 200, { user: { type: 'member', ...publicMember(member) } });
  }

  if (p === '/api/contact' && method === 'POST') {
    const name = cleanStr(body.name, 120);
    const email = cleanStr(body.email, 160).toLowerCase();
    const message = cleanStr(body.message, 2000);
    if (!name || !isEmail(email) || !message) {
      return sendJson(res, 400, { error: 'Name, a valid email and a message are required.' });
    }
    db.messages.unshift({ id: uid('msg'), name, email, message, createdAt: nowISO() });
    saveDb();
    return sendJson(res, 201, { message: 'Thank you! Your message has been received.' });
  }

  if (p === '/api/donate' && method === 'POST') {
    const name = cleanStr(body.name, 120);
    const email = cleanStr(body.email, 160).toLowerCase();
    const amount = Number(body.amount);
    const cause = cleanStr(body.cause, 80) || 'General';
    const note = cleanStr(body.note, 500);
    if (!name || !isEmail(email)) return sendJson(res, 400, { error: 'Name and a valid email are required.' });
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10000000) {
      return sendJson(res, 400, { error: 'Please enter a valid donation amount.' });
    }
    db.pledges.unshift({ id: uid('pl'), name, email, amount, cause, note, createdAt: nowISO() });
    saveDb();
    return sendJson(res, 201, {
      message: 'Thank you for your pledge! Online payment is not enabled yet — our team will contact you to complete your donation.',
    });
  }

  /* ----- admin auth ----- */
  if (p === '/api/admin/login' && method === 'POST') {
    const username = cleanStr(body.username, 80);
    const password = String(body.password || '');
    if (username !== db.admin.username || !verifyPassword(password, db.admin.salt, db.admin.passwordHash)) {
      return sendJson(res, 401, { error: 'Invalid admin username or password.' });
    }
    const token = createSession('admin', 'admin');
    return sendJson(res, 200, { message: 'Welcome, Admin.' }, { 'Set-Cookie': sessionCookie(token) });
  }
  if (p === '/api/admin/logout' && method === 'POST') {
    const s = getSession(req);
    if (s) sessions.delete(s.token);
    return sendJson(res, 200, { message: 'Signed out.' }, { 'Set-Cookie': clearCookie() });
  }

  /* ----- admin-only below ----- */
  if (p.startsWith('/api/admin/')) {
    if (!requireAdmin(req, res)) return;

    if (p === '/api/admin/stats' && method === 'GET') {
      const by = (st) => db.members.filter((m) => m.status === st).length;
      return sendJson(res, 200, {
        stats: {
          totalMembers: db.members.length, pending: by('Pending'), approved: by('Approved'),
          rejected: by('Rejected'), suspended: by('Suspended'),
          loginAttempts: db.loginAttempts.length,
          successfulLogins: db.loginAttempts.filter((a) => a.success).length,
          galleryItems: db.gallery.length, messages: db.messages.length, pledges: db.pledges.length,
          pledgeTotal: db.pledges.reduce((sum, x) => sum + (Number(x.amount) || 0), 0),
        },
      });
    }

    if (p === '/api/admin/members' && method === 'GET') {
      const q = cleanStr(url.searchParams.get('search') || '', 120).toLowerCase();
      let members = db.members.map(publicMember);
      if (q) members = members.filter((m) =>
        m.name.toLowerCase().includes(q) || m.email.includes(q) || m.status.toLowerCase().includes(q));
      members.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      return sendJson(res, 200, { members });
    }

    const memberMatch = p.match(/^\/api\/admin\/members\/([\w-]+)(\/status|\/logins)?$/);
    if (memberMatch) {
      const member = db.members.find((m) => m.id === memberMatch[1]);
      if (!member) return sendJson(res, 404, { error: 'Member not found.' });
      if (!memberMatch[2] && method === 'GET') {
        const history = db.loginAttempts.filter((a) => a.memberId === member.id);
        return sendJson(res, 200, { member: publicMember(member), loginHistory: history });
      }
      if (memberMatch[2] === '/logins' && method === 'GET') {
        return sendJson(res, 200, { loginHistory: db.loginAttempts.filter((a) => a.memberId === member.id) });
      }
      if (memberMatch[2] === '/status' && method === 'PATCH') {
        const status = cleanStr(body.status, 20);
        if (!['Pending', 'Approved', 'Rejected', 'Suspended'].includes(status)) {
          return sendJson(res, 400, { error: 'Invalid status.' });
        }
        member.status = status; saveDb();
        return sendJson(res, 200, { message: `Member ${status}.`, member: publicMember(member) });
      }
      if (!memberMatch[2] && method === 'DELETE') {
        db.members = db.members.filter((m) => m.id !== member.id);
        saveDb();
        return sendJson(res, 200, { message: 'Member deleted.' });
      }
    }

    if (p === '/api/admin/login-activity' && method === 'GET') {
      return sendJson(res, 200, { loginActivity: db.loginAttempts.slice(0, 200) });
    }
    if (p === '/api/admin/messages' && method === 'GET') return sendJson(res, 200, { messages: db.messages });
    if (p === '/api/admin/pledges' && method === 'GET') return sendJson(res, 200, { pledges: db.pledges });

    if (p === '/api/admin/content' && method === 'PUT') {
      const c = db.content;
      const fields = ['heroTitleTe', 'heroTextTe', 'heroTitleEn', 'heroTextEn', 'aboutTe', 'aboutEn',
        'contactEmail', 'contactPhone', 'contactAddress'];
      for (const f of fields) if (body[f] != null) c[f] = cleanStr(body[f], 2000);
      if (Array.isArray(body.causes)) {
        c.causes = body.causes.slice(0, 12).map((cause, i) => ({
          key: cleanStr(cause.key, 40) || 'cause-' + i,
          titleEn: cleanStr(cause.titleEn, 120), descEn: cleanStr(cause.descEn, 1000),
          titleTe: cleanStr(cause.titleTe, 120), descTe: cleanStr(cause.descTe, 1000),
        }));
      }
      saveDb();
      return sendJson(res, 200, { message: 'Website content updated.', content: db.content });
    }

    if (p === '/api/admin/gallery' && method === 'POST') {
      const urlField = cleanStr(body.url, 1000);
      const caption = cleanStr(body.caption, 200);
      const category = cleanStr(body.category, 60) || 'Education';
      if (!/^https?:\/\//i.test(urlField)) return sendJson(res, 400, { error: 'A valid image URL (http/https) is required.' });
      const item = { id: uid('g'), url: urlField, caption, category };
      db.gallery.unshift(item); saveDb();
      return sendJson(res, 201, { message: 'Gallery item added.', item });
    }
    const galleryMatch = p.match(/^\/api\/admin\/gallery\/([\w-]+)$/);
    if (galleryMatch) {
      const item = db.gallery.find((g) => g.id === galleryMatch[1]);
      if (!item) return sendJson(res, 404, { error: 'Gallery item not found.' });
      if (method === 'PUT') {
        if (body.url != null) {
          const u = cleanStr(body.url, 1000);
          if (!/^https?:\/\//i.test(u)) return sendJson(res, 400, { error: 'A valid image URL (http/https) is required.' });
          item.url = u;
        }
        if (body.caption != null) item.caption = cleanStr(body.caption, 200);
        if (body.category != null) item.category = cleanStr(body.category, 60);
        saveDb();
        return sendJson(res, 200, { message: 'Gallery item updated.', item });
      }
      if (method === 'DELETE') {
        db.gallery = db.gallery.filter((g) => g.id !== item.id);
        saveDb();
        return sendJson(res, 200, { message: 'Gallery item deleted.' });
      }
    }

    if (p === '/api/admin/change-password' && method === 'POST') {
      const current = String(body.currentPassword || '');
      const next = String(body.newPassword || '');
      if (!verifyPassword(current, db.admin.salt, db.admin.passwordHash)) {
        return sendJson(res, 401, { error: 'Current password is incorrect.' });
      }
      if (next.length < 10) return sendJson(res, 400, { error: 'New password must be at least 10 characters.' });
      const pw = hashPassword(next);
      db.admin.salt = pw.salt; db.admin.passwordHash = pw.hash;
      saveDb();
      return sendJson(res, 200, { message: 'Admin password changed.' });
    }

    return sendJson(res, 404, { error: 'Unknown admin endpoint.' });
  }

  return sendJson(res, 404, { error: 'Not found.' });
}

/* ---------------- static + server ---------------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
function serveStatic(req, res, url) {
  let filePath = path.join(PUBLIC_DIR, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!filePath.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(filePath, (err, data) => {
    if (err) { // SPA fallback
      return fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (e2, index) => {
        if (e2) { res.writeHead(404); return res.end('Not found'); }
        res.writeHead(200, { 'Content-Type': MIME['.html'], 'X-Content-Type-Options': 'nosniff' });
        res.end(index);
      });
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(data);
  });
}

loadDb();
const server = http.createServer((req, res) => {
  let url;
  try { url = new URL(req.url, 'http://localhost'); }
  catch { res.writeHead(400); return res.end('Bad request'); }
  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url).catch((e) => {
      console.error(e);
      if (!res.headersSent) sendJson(res, 500, { error: 'Server error.' });
    });
  } else if (req.method === 'GET') {
    serveStatic(req, res, url);
  } else {
    res.writeHead(405); res.end('Method not allowed');
  }
});
server.listen(PORT, () => console.log(`Janam Foundation running at http://localhost:${PORT}`));
