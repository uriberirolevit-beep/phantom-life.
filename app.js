
/* =========================================================
   PHANTOM LIFE — COMPLETE WEB APP
   Self-contained interface, persistent local data
   ========================================================= */

(() => {
  "use strict";

  const STORAGE_KEY = "phantomLifeDataV2";
  const STAT_NAMES = ["Knowledge", "Guts", "Proficiency", "Kindness", "Charm"];
  const MAX_RANK = 10;

  const freshData = () => ({
    xp: 0,
    stats: Object.fromEntries(STAT_NAMES.map(s => [s, 1])),
    statTrain: Object.fromEntries(STAT_NAMES.map(s => [s, 0])),
    activities: [],
    confidants: [],
    groups: []
  });

  let data;
  try {
    data = JSON.parse(localStorage.getItem(STORAGE_KEY)) || freshData();
  } catch {
    data = freshData();
  }

  data = { ...freshData(), ...data };
  data.stats = { ...freshData().stats, ...(data.stats || {}) };
  data.statTrain = { ...freshData().statTrain, ...(data.statTrain || {}) };
  data.activities ||= [];
  data.confidants ||= [];
  data.groups ||= [];

  let activeTab = "Home";
  let currentConfidant = null;
  let currentGroup = null;

  const save = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    render();
  };

  const id = () => crypto.randomUUID
    ? crypto.randomUUID()
    : String(Date.now()) + Math.random();

  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[c]);

  const today = () => new Date().toISOString().slice(0, 10);

  function rankInfo(points) {
    let rank = 1;
    let remaining = Math.max(0, Number(points) || 0);

    while (rank < MAX_RANK) {
      const needed = rank + 2;
      if (remaining < needed) {
        return { rank, earned: remaining, required: needed };
      }
      remaining -= needed;
      rank++;
    }
    return { rank: MAX_RANK, earned: 0, required: 0 };
  }

  function addRankPoints(person, amount) {
    person.progressPoints = Math.max(
      0, (Number(person.progressPoints) || 0) + Math.max(0, Number(amount) || 0)
    );
  }

  function statLevel(stat) {
    return Math.min(10, Math.max(1, Number(data.stats[stat]) || 1));
  }

  function addTrain(stat, amount) {
    if (!STAT_NAMES.includes(stat) || amount <= 0) return;
    data.statTrain[stat] = (data.statTrain[stat] || 0) + amount;

    while (data.stats[stat] < 10) {
      const needed = 100 + (data.stats[stat] - 1) * 25;
      if (data.statTrain[stat] < needed) break;
      data.statTrain[stat] -= needed;
      data.stats[stat]++;
    }
  }

  function periodKey(frequency) {
    const d = new Date();
    if (frequency === "Weekly") {
      const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
      const day = date.getUTCDay() || 7;
      date.setUTCDate(date.getUTCDate() + 4 - day);
      const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
      const week = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
      return `${date.getUTCFullYear()}-W${week}`;
    }
    return today();
  }

  function isActivityDone(activity) {
    if (!activity.frequency) return !!activity.isCompleted;
    return activity.lastCompletedPeriod === periodKey(activity.frequency);
  }

  function completeActivity(activityId) {
    const a = data.activities.find(x => x.id === activityId);
    if (!a || isActivityDone(a)) return;

    if (a.frequency) {
      a.lastCompletedPeriod = periodKey(a.frequency);
    } else {
      a.isCompleted = true;
    }

    data.xp += 10;
    if (a.trainStat && a.trainStat !== "None") {
      addTrain(a.trainStat, Number(a.trainReward) || 0);
    }
    save();
  }

  function deleteActivity(activityId) {
    if (!confirm("Delete this activity?")) return;
    data.activities = data.activities.filter(x => x.id !== activityId);
    save();
  }

  function editActivity(activityId) {
    const a = data.activities.find(x => x.id === activityId);
    if (!a) return;

    const title = prompt("Activity name:", a.title);
    if (title === null) return;
    if (!title.trim()) return alert("Please enter a name.");

    const frequency = prompt(
      "Repeat frequency: One-time, Daily or Weekly",
      a.frequency || "One-time"
    );
    if (frequency === null) return;
    const normalized = ["Daily", "Weekly"].includes(frequency)
      ? frequency : null;

    const stat = prompt(
      "Train stat: None, Knowledge, Guts, Proficiency, Kindness or Charm",
      a.trainStat || "None"
    );
    if (stat === null) return;

    const reward = prompt("Train reward amount:", String(a.trainReward || 0));
    if (reward === null) return;

    a.title = title.trim();
    if (a.frequency !== normalized) {
      a.isCompleted = false;
      a.lastCompletedPeriod = "";
    }
    a.frequency = normalized;
    a.trainStat = STAT_NAMES.includes(stat) ? stat : "None";
    a.trainReward = Math.max(0, Number(reward) || 0);
    save();
  }

  function addActivity(kind) {
    const title = prompt(`New ${kind.toLowerCase()} name:`);
    if (!title || !title.trim()) return;

    const frequency = prompt(
      "Repeat frequency: One-time, Daily or Weekly",
      kind === "Mission" ? "Daily" : "One-time"
    );
    if (frequency === null) return;

    const stat = prompt(
      "Train stat: None, Knowledge, Guts, Proficiency, Kindness or Charm",
      "None"
    );
    if (stat === null) return;

    const reward = prompt("Train reward amount:", "0");
    if (reward === null) return;

    data.activities.push({
      id: id(),
      kind,
      title: title.trim(),
      frequency: ["Daily", "Weekly"].includes(frequency) ? frequency : null,
      isCompleted: false,
      lastCompletedPeriod: "",
      trainStat: STAT_NAMES.includes(stat) ? stat : "None",
      trainReward: Math.max(0, Number(reward) || 0),
      createdAt: today()
    });
    save();
  }

  function addConfidant() {
    const name = prompt("Confidant name:");
    if (!name || !name.trim()) return;
    const description = prompt("Short description:") || "";
    const story = prompt("Their story:") || "";

    data.confidants.push({
      id: id(), name: name.trim(), description, paragraph: story,
      progressPoints: 0, tasks: [], hangouts: []
    });
    save();
  }

  function editConfidant(person) {
    const name = prompt("Confidant name:", person.name);
    if (name === null || !name.trim()) return;
    const description = prompt("Short description:", person.description || "");
    if (description === null) return;
    const story = prompt("Their story:", person.paragraph || "");
    if (story === null) return;

    person.name = name.trim();
    person.description = description;
    person.paragraph = story;
    save();
  }

  function deleteConfidant(personId) {
    if (!confirm("Delete this Confidant? Their individual history will be deleted too.")) return;
    data.confidants = data.confidants.filter(x => x.id !== personId);
    data.groups.forEach(g => {
      g.members = (g.members || []).filter(m => m.confidantID !== personId);
    });
    save();
  }

  function addPersonalTask(person) {
    const title = prompt("Personal task name:");
    if (!title || !title.trim()) return;
    person.tasks.push({ id: id(), title: title.trim(), isCompleted: false });
    save();
  }

  function completePersonalTask(person, task) {
    if (task.isCompleted) return;
    task.isCompleted = true;
    addRankPoints(person, 1);
    data.xp += 10;
    save();
  }

  function editPersonalTask(person, task) {
    const title = prompt("Edit task:", task.title);
    if (title === null || !title.trim()) return;
    task.title = title.trim();
    save();
  }

  function addHangout(person) {
    const plan = prompt("Describe the planned hangout:");
    if (!plan || !plan.trim()) return;
    person.hangouts.push({
      id: id(), plan: plan.trim(), isCompleted: false,
      whatHappened: "", pointsEarned: 0, completedAt: null
    });
    save();
  }

  function completeHangout(person, hangout) {
    const notes = prompt("What happened during the hangout?") ?? "";
    const pointsText = prompt("Confidant points earned:", "0");
    if (pointsText === null) return;
    const points = Math.max(0, Number(pointsText) || 0);

    hangout.whatHappened = notes;
    hangout.pointsEarned = points;
    hangout.completedAt = new Date().toISOString();
    hangout.isCompleted = true;
    addRankPoints(person, points);
    save();
  }

  function deleteHangout(person, hangoutId) {
    if (!confirm("Delete this hangout?")) return;
    person.hangouts = person.hangouts.filter(h => h.id !== hangoutId);
    save();
  }

  function addGroup() {
    if (data.confidants.length === 0) {
      return alert("Create individual Confidants before creating a group.");
    }
    const name = prompt("Group name:");
    if (!name || !name.trim()) return;

    const memberNames = data.confidants.map((c, i) => `${i + 1}. ${c.name}`).join("\n");
    const selected = prompt(
      `Enter member numbers separated by commas:\n${memberNames}`
    );
    if (!selected) return;

    const members = selected.split(",").map(x => {
      const index = Number(x.trim()) - 1;
      const person = data.confidants[index];
      return person ? { confidantID: person.id, story: "" } : null;
    }).filter(Boolean);

    if (!members.length) return alert("Select at least one valid member.");

    data.groups.push({
      id: id(), name: name.trim(), members,
      progressPoints: 0, hangouts: []
    });
    save();
  }

  function editGroup(group) {
    const name = prompt("Group name:", group.name);
    if (name === null || !name.trim()) return;

    const memberNames = data.confidants.map((c, i) => `${i + 1}. ${c.name}`).join("\n");
    const selected = prompt(
      `Select group members by number, separated by commas:\n${memberNames}`,
      group.members.map(m => {
        const index = data.confidants.findIndex(c => c.id === m.confidantID);
        return index >= 0 ? index + 1 : "";
      }).filter(Boolean).join(",")
    );
    if (selected === null) return;

    const members = selected.split(",").map(x => {
      const person = data.confidants[Number(x.trim()) - 1];
      return person ? {
        confidantID: person.id,
        story: group.members.find(m => m.confidantID === person.id)?.story || ""
      } : null;
    }).filter(Boolean);

    if (!members.length) return alert("A group must have at least one member.");
    group.name = name.trim();
    group.members = members;
    save();
  }

  function deleteGroup(groupId) {
    if (!confirm("Delete this group and its group hangout history?")) return;
    data.groups = data.groups.filter(g => g.id !== groupId);
    save();
  }

  function addGroupHangout(group) {
    const plan = prompt("Describe the planned group hangout:");
    if (!plan || !plan.trim()) return;
    group.hangouts.push({
      id: id(), plan: plan.trim(), isCompleted: false,
      whatHappened: "", groupPointsEarned: 0,
      individualPointsEarned: 0, completedAt: null
    });
    save();
  }

  function completeGroupHangout(group, hangout) {
    const notes = prompt("What happened during the group hangout?") ?? "";
    const groupText = prompt("Points earned by the GROUP:", "0");
    if (groupText === null) return;
    const individualText = prompt("Points earned by EACH INDIVIDUAL MEMBER:", "0");
    if (individualText === null) return;

    const groupPoints = Math.max(0, Number(groupText) || 0);
    const individualPoints = Math.max(0, Number(individualText) || 0);

    hangout.whatHappened = notes;
    hangout.groupPointsEarned = groupPoints;
    hangout.individualPointsEarned = individualPoints;
    hangout.completedAt = new Date().toISOString();
    hangout.isCompleted = true;

    addRankPoints(group, groupPoints);

    group.members.forEach(member => {
      const person = data.confidants.find(c => c.id === member.confidantID);
      if (person) addRankPoints(person, individualPoints);
    });
    save();
  }

  function statCard(stat) {
    const level = statLevel(stat);
    const points = data.statTrain[stat] || 0;
    const needed = level >= 10 ? 0 : 100 + (level - 1) * 25;
    const progress = needed ? Math.min(100, points / needed * 100) : 100;

    return `
      <div class="pl-card">
        <div class="pl-between">
          <strong>${esc(stat)}</strong><strong>LV ${level}</strong>
        </div>
        <div class="pl-bar"><span style="width:${progress}%"></span></div>
        <small>${level >= 10 ? "MAX LEVEL" : `${points} / ${needed} Train`}</small>
      </div>`;
  }

  function activityCard(a) {
    const done = isActivityDone(a);
    const frequency = a.frequency || "One-time";
    return `
      <article class="pl-card">
        <div class="pl-between">
          <strong>${esc(a.title)}</strong>
          <span class="pl-tag">${esc(frequency)}</span>
        </div>
        <p class="pl-muted">${done ? "Completed" : "In progress"} · ${esc(a.trainStat || "No stat")} +${Number(a.trainReward) || 0}</p>
        <div class="pl-actions">
          <button data-action="complete-activity" data-id="${a.id}" ${done ? "disabled" : ""}>${done ? "DONE" : "Complete"}</button>
          <button class="pl-secondary" data-action="edit-activity" data-id="${a.id}">Edit</button>
          <button class="pl-danger" data-action="delete-activity" data-id="${a.id}">Delete</button>
        </div>
      </article>`;
  }

  function homeView() {
    const completed = data.activities.filter(isActivityDone).length;
    return `
      <section class="pl-grid pl-grid-3">
        <div class="pl-card pl-highlight"><small>PLAYER XP</small><div class="pl-big">${data.xp}</div></div>
        <div class="pl-card"><small>ACTIVITIES</small><div class="pl-big">${data.activities.length}</div></div>
        <div class="pl-card"><small>COMPLETED</small><div class="pl-big">${completed}</div></div>
      </section>
      <h2>YOUR STATS</h2>
      <section class="pl-grid">${STAT_NAMES.map(statCard).join("")}</section>
      <h2>RECENT ACTIVITIES</h2>
      ${data.activities.slice(-4).reverse().map(activityCard).join("") || `<p class="pl-muted">No activities yet.</p>`}
      <h2>CONFIDANTS</h2>
      <p>${data.confidants.length} individual Confidants · ${data.groups.length} groups</p>`;
  }

  function activitiesView(kind) {
    const list = data.activities.filter(a => a.kind === kind);
    return `
      <div class="pl-between">
        <div><h2>${kind === "Task" ? "YOUR TASKS" : "YOUR MISSIONS"}</h2>
        <p class="pl-muted">${kind === "Task" ? "One-time and recurring tasks." : "Your recurring missions."}</p></div>
        <button data-action="add-activity" data-kind="${kind}">+ Add ${kind}</button>
      </div>
      ${list.map(activityCard).join("") || `<p class="pl-muted">No ${kind.toLowerCase()}s yet. Add your first one.</p>`}`;
  }

  function trainView() {
    return `
      <h2>TRAIN YOUR STATS</h2>
      <p class="pl-muted">Train is earned by completing activities that have a stat reward.</p>
      <section class="pl-grid">${STAT_NAMES.map(statCard).join("")}</section>
      <div class="pl-card">
        <h3>MANUAL TRAINING</h3>
        <p class="pl-muted">Add Train directly to a stat.</p>
        <select id="pl-train-stat">${STAT_NAMES.map(s => `<option>${esc(s)}</option>`).join("")}</select>
        <input id="pl-train-amount" type="number" min="1" value="10">
        <button data-action="manual-train">Add Train</button>
      </div>`;
  }

  function confidantCard(person) {
    const rank = rankInfo(person.progressPoints);
    return `
      <article class="pl-card">
        <div class="pl-between"><strong>${esc(person.name)}</strong><span class="pl-tag">RANK ${rank.rank}</span></div>
        <p class="pl-muted">${esc(person.description || "Confidant")}</p>
        <p>${(person.hangouts || []).filter(h => h.isCompleted).length} completed hangouts · ${(person.tasks || []).length} personal tasks</p>
        <div class="pl-actions">
          <button data-action="open-confidant" data-id="${person.id}">Open profile</button>
          <button class="pl-secondary" data-action="edit-confidant" data-id="${person.id}">Edit</button>
          <button class="pl-danger" data-action="delete-confidant" data-id="${person.id}">Delete</button>
        </div>
      </article>`;
  }

  function groupCard(group) {
    const rank = rankInfo(group.progressPoints);
    return `
      <article class="pl-card">
        <div class="pl-between"><strong>${esc(group.name)}</strong><span class="pl-tag">GROUP RANK ${rank.rank}</span></div>
        <p class="pl-muted">${group.members.length} members · ${group.hangouts.filter(h => h.isCompleted).length} completed hangouts</p>
        <div class="pl-actions">
          <button data-action="open-group" data-id="${group.id}">Open group</button>
          <button class="pl-secondary" data-action="edit-group" data-id="${group.id}">Edit</button>
          <button class="pl-danger" data-action="delete-group" data-id="${group.id}">Delete</button>
        </div>
      </article>`;
  }

  function confidantsView() {
    return `
      <div class="pl-between"><h2>CONFIDANTS</h2><button data-action="add-confidant">+ Add</button></div>
      ${data.confidants.map(confidantCard).join("") || `<p class="pl-muted">No Confidants yet.</p>`}
      <div class="pl-between"><h2>CONFIDANT GROUPS</h2><button data-action="add-group">+ Add Group</button></div>
      ${data.groups.map(groupCard).join("") || `<p class="pl-muted">No groups yet.</p>`}`;
  }

  function personDetailView(person) {
    const rank = rankInfo(person.progressPoints);
    const planned = person.hangouts.filter(h => !h.isCompleted);
    const completed = person.hangouts.filter(h => h.isCompleted).slice().reverse();

    return `
      <button class="pl-secondary" data-action="back-confidants">← Back to Confidants</button>
      <div class="pl-card pl-highlight">
        <div class="pl-between"><h2>${esc(person.name)}</h2><button class="pl-secondary" data-action="edit-confidant" data-id="${person.id}">Edit</button></div>
        <p>${esc(person.description)}</p>
        <p>${esc(person.paragraph)}</p>
        <h3>CONFIDANT RANK ${rank.rank}</h3>
        <div class="pl-bar"><span style="width:${rank.required ? rank.earned / rank.required * 100 : 100}%"></span></div>
        <small>${rank.required ? `${rank.earned} / ${rank.required} points · ${rank.required - rank.earned} to next rank` : "MAX RANK"}</small>
      </div>
      <div class="pl-between"><h3>PERSONAL TASKS</h3><button data-action="add-personal-task" data-id="${person.id}">+ Add Task</button></div>
      ${person.tasks.map(t => `
        <div class="pl-card">
          <div class="pl-between"><span class="${t.isCompleted ? "pl-done" : ""}">${esc(t.title)}</span>
          <span>${t.isCompleted ? "DONE" : ""}</span></div>
          <div class="pl-actions">
            <button data-action="complete-personal-task" data-id="${person.id}" data-task="${t.id}" ${t.isCompleted ? "disabled" : ""}>Complete (+1 rank point, +10 XP)</button>
            <button class="pl-secondary" data-action="edit-personal-task" data-id="${person.id}" data-task="${t.id}">Edit</button>
            <button class="pl-danger" data-action="delete-personal-task" data-id="${person.id}" data-task="${t.id}">Delete</button>
          </div>
        </div>`).join("") || `<p class="pl-muted">No personal tasks.</p>`}
      <div class="pl-between"><h3>HANGOUTS</h3><button data-action="add-hangout" data-id="${person.id}">+ Add Hangout Plan</button></div>
      <h4>PLANNED HANGOUTS</h4>
      ${planned.map(h => `
        <div class="pl-card">
          <p>${esc(h.plan)}</p>
          <div class="pl-actions">
            <button data-action="complete-hangout" data-id="${person.id}" data-hangout="${h.id}">Complete Hangout</button>
            <button class="pl-danger" data-action="delete-hangout" data-id="${person.id}" data-hangout="${h.id}">Delete</button>
          </div>
        </div>`).join("") || `<p class="pl-muted">No planned hangouts.</p>`}
      <h4>COMPLETED HANGOUTS (${completed.length})</h4>
      ${completed.map(h => `
        <div class="pl-card">
          <small>${h.completedAt ? new Date(h.completedAt).toLocaleString() : "Completed"}</small>
          <p><strong>PLAN:</strong> ${esc(h.plan)}</p>
          <p><strong>WHAT HAPPENED:</strong> ${esc(h.whatHappened)}</p>
          <p><strong>POINTS EARNED:</strong> ${h.pointsEarned}</p>
        </div>`).join("") || `<p class="pl-muted">Completed hangouts will appear here.</p>`}`;
  }

  function groupDetailView(group) {
    const rank = rankInfo(group.progressPoints);
    const planned = group.hangouts.filter(h => !h.isCompleted);
    const completed = group.hangouts.filter(h => h.isCompleted).slice().reverse();

    return `
      <button class="pl-secondary" data-action="back-confidants">← Back to Confidants</button>
      <div class="pl-card pl-highlight">
        <div class="pl-between"><h2>${esc(group.name)}</h2><button class="pl-secondary" data-action="edit-group" data-id="${group.id}">Edit</button></div>
        <h3>GROUP RANK ${rank.rank}</h3>
        <div class="pl-bar"><span style="width:${rank.required ? rank.earned / rank.required * 100 : 100}%"></span></div>
        <small>${rank.required ? `${rank.earned} / ${rank.required} points · ${rank.required - rank.earned} to next rank` : "MAX RANK"}</small>
        <p class="pl-muted">The group's rank is independent of each member's individual rank.</p>
      </div>
      <h3>GROUP MEMBERS</h3>
      ${group.members.map(m => {
        const p = data.confidants.find(c => c.id === m.confidantID);
        if (!p) return "";
        const r = rankInfo(p.progressPoints);
        return `<div class="pl-card"><div class="pl-between"><strong>${esc(p.name)}</strong><span class="pl-tag">RANK ${r.rank}</span></div><p class="pl-muted">${esc(m.story || p.description || "")}</p></div>`;
      }).join("")}
      <div class="pl-between"><h3>GROUP HANGOUTS</h3><button data-action="add-group-hangout" data-id="${group.id}">+ Add Group Hangout</button></div>
      <h4>PLANNED GROUP HANGOUTS</h4>
      ${planned.map(h => `
        <div class="pl-card">
          <p>${esc(h.plan)}</p>
          <div class="pl-actions">
            <button data-action="complete-group-hangout" data-id="${group.id}" data-hangout="${h.id}">Complete Group Hangout</button>
            <button class="pl-danger" data-action="delete-group-hangout" data-id="${group.id}" data-hangout="${h.id}">Delete</button>
          </div>
        </div>`).join("") || `<p class="pl-muted">No planned group hangouts.</p>`}
      <h4>COMPLETED GROUP HANGOUTS (${completed.length})</h4>
      ${completed.map(h => `
        <div class="pl-card">
          <small>${h.completedAt ? new Date(h.completedAt).toLocaleString() : "Completed"}</small>
          <p><strong>PLAN:</strong> ${esc(h.plan)}</p>
          <p><strong>WHAT HAPPENED:</strong> ${esc(h.whatHappened)}</p>
          <p><strong>GROUP POINTS:</strong> ${h.groupPointsEarned}</p>
          <p><strong>POINTS FOR EACH MEMBER:</strong> ${h.individualPointsEarned}</p>
        </div>`).join("") || `<p class="pl-muted">Completed group hangouts will appear here.</p>`}`;
  }

  function backupView() {
    return `
      <h2>DATA & BACKUP</h2>
      <div class="pl-card">
        <h3>Export Backup</h3>
        <p class="pl-muted">Save a copy of your Phantom Life data as a JSON file.</p>
        <button data-action="export">Export Data</button>
      </div>
      <div class="pl-card">
        <h3>Import Backup</h3>
        <p class="pl-muted">Restore a previously exported JSON backup. This replaces the current data.</p>
        <input type="file" id="pl-import-file" accept=".json,application/json">
        <button data-action="import">Import Data</button>
      </div>
      <div class="pl-card">
        <h3>Local Storage</h3>
        <p class="pl-muted">Your data is saved in this browser on this device. Export a backup before clearing browser data or changing devices.</p>
      </div>`;
  }

  function injectStyles() {
    if (document.getElementById("phantom-life-styles")) return;
    const style = document.createElement("style");
    style.id = "phantom-life-styles";
    style.textContent = `
      :root { color-scheme: dark; }
      body { margin:0; background:#100d19; color:#f5efff; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; }
      #phantom-life-app { max-width:900px; margin:auto; padding:20px 16px 90px; }
      .pl-header { padding:14px 0 22px; }
      .pl-brand { font-size:27px; font-weight:950; letter-spacing:3px; color:#d7a8ff; }
      .pl-subtitle { color:#a99ab8; font-size:12px; letter-spacing:2px; }
      .pl-nav { display:flex; gap:7px; overflow-x:auto; padding:10px 0 18px; position:sticky; top:0; background:#100d19; z-index:5; }
      .pl-nav button { white-space:nowrap; }
      button { border:0; border-radius:10px; background:#8b4dd1; color:white; padding:11px 14px; font-weight:750; cursor:pointer; }
      button:disabled { opacity:.45; cursor:default; }
      .pl-nav button.active { background:#d7a8ff; color:#241334; }
      .pl-secondary { background:#332641; }
      .pl-danger { background:#642d43; }
      .pl-card { background:#1e1929; border:1px solid #382c49; border-radius:15px; padding:15px; margin:10px 0; min-width:0; }
      .pl-highlight { background:linear-gradient(140deg,#302044,#20182c); border-color:#65428b; }
      .pl-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(145px,1fr)); gap:10px; }
      .pl-grid-3 { grid-template-columns:repeat(3,minmax(0,1fr)); }
      .pl-big { font-size:30px; font-weight:900; margin-top:8px; }
      .pl-between { display:flex; align-items:center; justify-content:space-between; gap:10px; }
      .pl-between h2,.pl-between h3 { margin:10px 0; }
      .pl-tag { background:#49315f; color:#e3c6ff; padding:5px 9px; border-radius:20px; font-size:11px; font-weight:800; }
      .pl-muted, small { color:#b6a9c4; }
      .pl-bar { height:8px; background:#3a3047; border-radius:10px; overflow:hidden; margin:10px 0; }
      .pl-bar span { display:block; height:100%; background:#bd83f4; border-radius:10px; }
      .pl-actions { display:flex; flex-wrap:wrap; gap:7px; margin-top:12px; }
      .pl-done { text-decoration:line-through; opacity:.6; }
      input,select { background:#15111e; border:1px solid #57436d; color:#fff; border-radius:9px; padding:11px; margin:5px 5px 5px 0; max-width:100%; }
      h2 { font-size:17px; letter-spacing:1px; margin-top:25px; }
      h3 { font-size:15px; letter-spacing:.6px; }
      h4 { color:#c9a8e9; font-size:12px; letter-spacing:1px; margin-top:22px; }
      p { line-height:1.5; }
      @media(max-width:480px) { #phantom-life-app { padding:14px 12px 70px; } .pl-grid-3 { grid-template-columns:repeat(3,minmax(0,1fr)); } .pl-grid-3 .pl-card { padding:10px 7px; } .pl-big { font-size:23px; } .pl-nav button { padding:10px; font-size:12px; } }
    `;
    document.head.appendChild(style);
  }

  function render() {
    injectStyles();

    let root = document.getElementById("phantom-life-app");
    if (!root) {
      root = document.createElement("main");
      root.id = "phantom-life-app";
      document.body.replaceChildren(root);
    }

    let content = "";
    if (currentConfidant) {
      const person = data.confidants.find(c => c.id === currentConfidant);
      if (person) content = personDetailView(person);
      else currentConfidant = null;
    }
    if (currentGroup) {
      const group = data.groups.find(g => g.id === currentGroup);
      if (group) content = groupDetailView(group);
      else currentGroup = null;
    }

    if (!currentConfidant && !currentGroup) {
      switch (activeTab) {
        case "Home": content = homeView(); break;
        case "Tasks": content = activitiesView("Task"); break;
        case "Missions": content = activitiesView("Mission"); break;
        case "Train": content = trainView(); break;
        case "Confidants": content = confidantsView(); break;
        case "Backup": content = backupView(); break;
      }
    }

    root.innerHTML = `
      <header class="pl-header">
        <div class="pl-brand">PHANTOM LIFE</div>
        <div class="pl-subtitle">BUILD YOUR REALITY · ONE DAY AT A TIME</div>
      </header>
      ${!currentConfidant && !currentGroup ? `
        <nav class="pl-nav">
          ${["Home","Tasks","Missions","Train","Confidants","Backup"].map(tab =>
            `<button class="${activeTab === tab ? "active" : ""}" data-action="tab" data-tab="${tab}">${tab}</button>`
          ).join("")}
        </nav>` : ""}
      <section>${content}</section>
      <footer class="pl-muted" style="text-align:center;padding:30px 0 10px;font-size:11px">PHANTOM LIFE · YOUR PROGRESS, YOUR JOURNEY</footer>`;
  }

  document.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    const action = button.dataset.action;
    const itemId = button.dataset.id;

    if (action === "tab") {
      currentConfidant = null;
      currentGroup = null;
      activeTab = button.dataset.tab;
      render();
    }
    if (action === "add-activity") addActivity(button.dataset.kind);
    if (action === "complete-activity") completeActivity(itemId);
    if (action === "edit-activity") editActivity(itemId);
    if (action === "delete-activity") deleteActivity(itemId);

    if (action === "manual-train") {
      const stat = document.getElementById("pl-train-stat")?.value;
      const amount = Math.max(0, Number(document.getElementById("pl-train-amount")?.value) || 0);
      addTrain(stat, amount);
      save();
    }

    if (action === "add-confidant") addConfidant();
    if (action === "edit-confidant") {
      const person = data.confidants.find(c => c.id === itemId);
      if (person) editConfidant(person);
    }
    if (action === "delete-confidant") deleteConfidant(itemId);
    if (action === "open-confidant") {
      currentConfidant = itemId;
      currentGroup = null;
      render();
    }
    if (action === "back-confidants") {
      currentConfidant = null;
      currentGroup = null;
      activeTab = "Confidants";
      render();
    }
    if (action === "add-personal-task") {
      const p = data.confidants.find(c => c.id === itemId);
      if (p) addPersonalTask(p);
    }
    if (action === "complete-personal-task") {
      const p = data.confidants.find(c => c.id === itemId);
      const t = p?.tasks.find(x => x.id === button.dataset.task);
      if (p && t) completePersonalTask(p, t);
    }
    if (action === "edit-personal-task") {
      const p = data.confidants.find(c => c.id === itemId);
      const t = p?.tasks.find(x => x.id === button.dataset.task);
      if (p && t) editPersonalTask(p, t);
    }
    if (action === "delete-personal-task") {
      const p = data.confidants.find(c => c.id === itemId);
      if (p && confirm("Delete this personal task?")) {
        p.tasks = p.tasks.filter(x => x.id !== button.dataset.task);
        save();
      }
    }
    if (action === "add-hangout") {
      const p = data.confidants.find(c => c.id === itemId);
      if (p) addHangout(p);
    }
    if (action === "complete-hangout") {
      const p = data.confidants.find(c => c.id === itemId);
      const h = p?.hangouts.find(x => x.id === button.dataset.hangout);
      if (p && h) completeHangout(p, h);
    }
    if (action === "delete-hangout") {
      const p = data.confidants.find(c => c.id === itemId);
      if (p) deleteHangout(p, button.dataset.hangout);
    }

    if (action === "add-group") addGroup();
    if (action === "edit-group") {
      const g = data.groups.find(x => x.id === itemId);
      if (g) editGroup(g);
    }
    if (action === "delete-group") deleteGroup(itemId);
    if (action === "open-group") {
      currentGroup = itemId;
      currentConfidant = null;
      render();
    }
    if (action === "add-group-hangout") {
      const g = data.groups.find(x => x.id === itemId);
      if (g) addGroupHangout(g);
    }
    if (action === "complete-group-hangout") {
      const g = data.groups.find(x => x.id === itemId);
      const h = g?.hangouts.find(x => x.id === button.dataset.hangout);
      if (g && h) completeGroupHangout(g, h);
    }
    if (action === "delete-group-hangout") {
      const g = data.groups.find(x => x.id === itemId);
      if (g && confirm("Delete this group hangout?")) {
        g.hangouts = g.hangouts.filter(x => x.id !== button.dataset.hangout);
        save();
      }
    }

    if (action === "export") {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "phantom-life-backup.json";
      a.click();
      URL.revokeObjectURL(url);
    }
    if (action === "import") {
      const file = document.getElementById("pl-import-file")?.files?.[0];
      if (!file) return alert("Choose a backup file first.");
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = JSON.parse(reader.result);
          if (!imported || !Array.isArray(imported.activities) ||
              !Array.isArray(imported.confidants) || !Array.isArray(imported.groups)) {
            throw new Error("Invalid backup format");
          }
          if (!confirm("Replace all current Phantom Life data with this backup?")) return;
          data = { ...freshData(), ...imported };
          save();
          alert("Backup restored.");
        } catch {
          alert("Could not read this backup file.");
        }
      };
      reader.readAsText(file);
    }
  });

  render();
})();
