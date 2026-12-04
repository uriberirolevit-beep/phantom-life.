const KEY = 'phantomLifeDataV1';

const defaults = () => ({
  xp: 0,
  activities: [],
  stats: {
    Knowledge: 1, Guts: 1, Proficiency: 1, Kindness: 1, Charm: 1
  },
  train: {
    Knowledge: 0, Guts: 0, Proficiency: 0, Kindness: 0, Charm: 0
  },
  confidants: []
});

let data;
try {
  data = { ...defaults(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
} catch {
  data = defaults();
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(data));
  render();
}

function esc(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;',
    '"': '&quot;', "'": '&#39;'
  })[c]);
}

function level() {
  return Math.floor(data.xp / 100) + 1;
}

function updateHeader() {
  document.querySelector('#level').textContent = level();
  document.querySelector('#xp').textContent =
    `${data.xp % 100} / 100 XP · ${data.xp} total`;
  document.querySelector('#xpbar').style.width =
    (data.xp % 100) + '%';
}

let tab = 'home';

function render() {
  updateHeader();

  document.querySelectorAll('nav button').forEach(b =>
    b.classList.toggle('active', b.dataset.tab === tab)
  );

  const v = document.querySelector('#view');

  if (tab === 'home') {
    v.innerHTML = `
      <div class="panel">
        <h2>Welcome back.</h2>
        <p class="muted">Build your second life, one action at a time.</p>
        <div class="row">
          <div><small>TASKS & MISSIONS</small><h2>${data.activities.length}</h2></div>
          <div><small>CONFIDANTS</small><h2>${data.confidants.length}</h2></div>
          <div><small>TOTAL XP</small><h2>${data.xp}</h2></div>
        </div>
      </div>
      <div class="panel">
        <h3>Quick actions</h3>
        <div class="row">
          <button onclick="openActivity()">+ Add Task / Mission</button>
          <button class="secondary" onclick="tab='confidants';render()">View Confidants</button>
        </div>
      </div>`;
  }

  else if (tab === 'activities') {
    v.innerHTML = `
      <div class="row">
        <h2 style="flex:1">Tasks & Missions</h2>
        <button onclick="openActivity()">+ Add</button>
      </div>` +
      (data.activities.length
        ? data.activities.map(a => `
          <article class="item">
            <button class="check" onclick="complete('${a.id}')">
              ${a.done ? '✓' : '○'}
            </button>
            <div class="grow">
              <h3>${esc(a.title)}</h3>
              <small>
                ${a.kind} · ${a.repeat === 'once' ? 'One-time' : a.repeat}
                · ${a.done ? 'Completed' : 'Open'}
                · ${a.reward} Train
                ${a.stat === 'None' ? '' : '(' + esc(a.stat) + ')'}
              </small>
            </div>
            <button class="secondary" onclick="openActivity('${a.id}')">Edit</button>
            <button class="danger" onclick="removeActivity('${a.id}')">×</button>
          </article>
        `).join('')
        : '<p class="empty">No tasks or missions yet. Add your first one.</p>');
  }

  else if (tab === 'stats') {
    v.innerHTML = '<h2>Train</h2>' +
      Object.keys(data.stats).map(s => {
        const n = data.stats[s];
        const t = data.train[s];
        const need = 100 + 25 * (n - 1);

        return `
          <div class="stat">
            <b>${s}</b>
            <b>Level ${n}</b>
            <small>${n >= 10 ? 'MAX LEVEL' : `${t} / ${need} Train`}</small>
            <small>${n >= 10 ? '' : `${Math.floor(t / need * 100)}%`}</small>
            <progress max="${need}" value="${t}"></progress>
          </div>`;
      }).join('');
  }

  else if (tab === 'confidants') {
    v.innerHTML = `
      <div class="row">
        <h2 style="flex:1">Confidants</h2>
        <button onclick="document.querySelector('#personeditor').showModal()">+ Add</button>
      </div>` +
      (data.confidants.length
        ? data.confidants.map(c => `
          <article class="item">
            <div class="grow">
              <h3>${esc(c.name)}</h3>
              <small>Rank ${c.rank} / 10 · ${c.points} points</small>
              <p class="muted">${esc(c.story)}</p>
            </div>
            <button onclick="addBond('${c.id}',1)">+1</button>
            <button class="danger" onclick="removePerson('${c.id}')">×</button>
          </article>
        `).join('')
        : '<p class="empty">No Confidants yet. Add someone to begin.</p>');
  }

  else if (tab === 'backup') {
    v.innerHTML = `
      <div class="panel">
        <h2>Manual backup</h2>
        <p class="notice">
          Your game data is saved on this device. Export a backup file
          regularly. To move progress to another device, transfer the
          encrypted file privately and restore it there.
        </p>
        <button onclick="exportData()">Export encrypted backup</button>
        <label>
          Restore from backup
          <input type="file" id="restorefile" accept="application/json"
            onchange="restoreData(event)">
        </label>
        <p class="notice">Keep your backup password safe. It cannot be recovered.</p>
      </div>`;
  }
}

function openActivity(id) {
  const a = data.activities.find(x => x.id === id);

  document.querySelector('#editheading').textContent =
    a ? 'Edit activity' : 'Add activity';
  document.querySelector('#editid').value = a?.id || '';
  document.querySelector('#title').value = a?.title || '';
  document.querySelector('#kind').value = a?.kind || 'Task';
  document.querySelector('#repeat').value = a?.repeat || 'once';
  document.querySelector('#reward').value = a?.reward ?? 10;
  document.querySelector('#stat').value = a?.stat || 'Knowledge';

  document.querySelector('#editor').showModal();
}

document.querySelector('#editform').addEventListener('submit', e => {
  if (e.submitter?.value !== 'save') return;
  e.preventDefault();

  const id = document.querySelector('#editid').value;
  const old = data.activities.find(x => x.id === id);

  const a = {
    id: id || crypto.randomUUID(),
    title: document.querySelector('#title').value.trim(),
    kind: document.querySelector('#kind').value,
    repeat: document.querySelector('#repeat').value,
    reward: Math.max(0, +document.querySelector('#reward').value || 0),
    stat: document.querySelector('#stat').value,
    done: old?.done || false
  };

  if (id) {
    data.activities = data.activities.map(x => x.id === id ? a : x);
  } else {
    data.activities.push(a);
  }

  document.querySelector('#editor').close();
  save();
});

function complete(id) {
  const a = data.activities.find(x => x.id === id);
  if (!a || a.done) return;

  a.done = true;
  data.xp += 10;

  if (a.stat !== 'None' && a.reward > 0) {
    data.train[a.stat] += a.reward;

    while (
      data.stats[a.stat] < 10 &&
      data.train[a.stat] >= 100 + 25 * (data.stats[a.stat] - 1)
    ) {
      data.train[a.stat] -= 100 + 25 * (data.stats[a.stat] - 1);
      data.stats[a.stat]++;
    }
  }

  save();
}

function removeActivity(id) {
  if (confirm('Delete this activity?')) {
    data.activities = data.activities.filter(x => x.id !== id);
    save();
  }
}

document.querySelector('#personform').addEventListener('submit', e => {
  if (e.submitter?.value !== 'save') return;
  e.preventDefault();

  data.confidants.push({
    id: crypto.randomUUID(),
    name: document.querySelector('#personname').value.trim(),
    story: document.querySelector('#personstory').value.trim(),
    rank: 1,
    points: 0
  });

  document.querySelector('#personform').reset();
  document.querySelector('#personeditor').close();
  save();
});

function addBond(id, points) {
  const c = data.confidants.find(x => x.id === id);
  if (!c || c.rank >= 10) return;

  c.points += points;

  while (c.rank < 10 && c.points >= c.rank + 2) {
    c.points -= c.rank + 2;
    c.rank++;
  }

  save();
}

function removePerson(id) {
  if (confirm('Delete this Confidant?')) {
    data.confidants = data.confidants.filter(x => x.id !== id);
    save();
  }
}

async function deriveKey(password, salt) {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function exportData() {
  const password = prompt('Choose a password to encrypt your backup.');
  if (!password) return;

  if (password.length < 8) {
    alert('Use at least 8 characters.');
    return;
  }

  try {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(password, salt);

    const plain = new TextEncoder().encode(JSON.stringify(data));
    const cipher = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv }, key, plain
    );

    const b64 = x => btoa(String.fromCharCode(...new Uint8Array(x)));

    const backup = {
      format: 'PhantomLifeEncryptedBackup1',
      salt: b64(salt),
      iv: b64(iv),
      ciphertext: b64(cipher)
    };

    const blob = new Blob([JSON.stringify(backup)], {
      type: 'application/json'
    });

    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'phantom-life-encrypted-backup.json';
    a.click();
    URL.revokeObjectURL(a.href);
  } catch {
    alert('Backup encryption failed. Use the installed HTTPS app.');
  }
}

async function restoreData(e) {
  const f = e.target.files[0];
  if (!f) return;

  try {
    const raw = JSON.parse(await f.text());

    if (raw.format !== 'PhantomLifeEncryptedBackup1') {
      throw new Error('Invalid backup');
    }

    const password = prompt('Enter the backup password.');
    if (!password) return;

    const from = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
    const key = await deriveKey(password, from(raw.salt));

    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: from(raw.iv) },
      key,
      from(raw.ciphertext)
    );

    const restored = JSON.parse(new TextDecoder().decode(plain));

    if (!restored || typeof restored !== 'object' || !('xp' in restored)) {
      throw new Error('Invalid data');
    }

    if (confirm('Replace the current game data with this backup?')) {
      data = { ...defaults(), ...restored };
      save();
      alert('Backup restored.');
    }
  } catch {
    alert('Backup could not be opened. Check the password and file.');
  }

  e.target.value = '';
}

document.querySelectorAll('nav button').forEach(b => {
  b.addEventListener('click', () => {
    tab = b.dataset.tab;
    render();
  });
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

render();
