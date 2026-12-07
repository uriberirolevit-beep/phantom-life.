/* PHANTOM LIFE — expanded web edition — hangout XP rewards and manual progression downgrades */
(() => {
  'use strict';

  const KEY = 'phantomLifeDataV1';
  const STATS = ['Knowledge','Guts','Proficiency','Kindness','Charm'];

  const THEMES = {
    purple:{name:'Purple',light:'#a78bfa',dark:'#7c3aed'},
    blue:{name:'Blue',light:'#7dd3fc',dark:'#0284c7'},
    green:{name:'Green',light:'#86efac',dark:'#16a34a'},
    red:{name:'Red',light:'#fca5a5',dark:'#dc2626'},
    pink:{name:'Pink',light:'#f9a8d4',dark:'#db2777'},
    orange:{name:'Orange',light:'#fdba74',dark:'#ea580c'}
  };

  const $ = (s,root=document) => root.querySelector(s);

  const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({
    '&':'&amp;',
    '<':'&lt;',
    '>':'&gt;',
    '"':'&quot;',
    "'":'&#39;'
  }[c]));

  const uid = () =>
    crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  const clampInt = (value,min,max) =>
    Math.max(min,Math.min(max,Math.floor(Number(value)||0)));

  const fresh = () => ({
    xp:0,
    stats:Object.fromEntries(STATS.map(s=>[s,{level:1,train:0}])),
    tasks:[],
    missions:[],
    confidants:[],
    groups:[]
  });

  let state = fresh();

  try {
    const old = JSON.parse(localStorage.getItem(KEY)||'null');
    if(old && typeof old==='object') {
      state={...fresh(),...old};
    }
  } catch(e) {
    console.warn('Could not load saved Phantom Life data',e);
  }

  // Normalize earlier records without deleting existing progress.
  state.tasks = Array.isArray(state.tasks) ? state.tasks : [];
  state.missions = Array.isArray(state.missions) ? state.missions : [];

  state.confidants = Array.isArray(state.confidants)
    ? state.confidants.map(c=>({
        ...c,
        id:c.id||uid(),
        name:c.name||'Confidant',
        description:c.description||'',
        paragraph:c.paragraph||c.story||'',
        tasks:Array.isArray(c.tasks)?c.tasks:[],
        progressPoints:Number(c.progressPoints ?? c.rankPoints ?? 0),
        hangouts:Array.isArray(c.hangouts)?c.hangouts:[],
        legacyHangoutsCompleted:Number(c.legacyHangoutsCompleted||c.hangoutsCompleted||0)
      }))
    : [];

  state.groups = Array.isArray(state.groups)
    ? state.groups.map(g=>({
        ...g,
        id:g.id||uid(),
        name:g.name||'Confidant Group',
        members:Array.isArray(g.members)?g.members:[],
        progressPoints:Number(g.progressPoints||0),
        hangouts:Array.isArray(g.hangouts)?g.hangouts:[]
      }))
    : [];

  state.stats = state.stats && typeof state.stats==='object'
    ? state.stats
    : {};

  STATS.forEach(s=>{
    const v=state.stats[s];
    state.stats[s]=v&&typeof v==='object'
      ? {level:Number(v.level||1),train:Number(v.train||0)}
      : {level:Number(v||1),train:0};
  });

  state.xp=Math.max(0,Number(state.xp||0));
  state.theme=THEMES[state.theme]?state.theme:'purple';

  let tab='home';
  let activeConfidant=null;
  let activeGroup=null;

  document.body.innerHTML=`
    <main id="pl-app">
      <header class="top">
        <h1>PHANTOM LIFE</h1>
        <p>YOUR SECOND LIFE STARTS NOW</p>
      </header>
      <nav class="tabs" id="tabs"></nav>
      <section id="view"></section>
    </main>
    <div id="modal-root"></div>
  `;

  const view=$('#view');
  const tabs=$('#tabs');
  const modalRoot=$('#modal-root');

  function save(){
    localStorage.setItem(KEY,JSON.stringify(state));
  }

  function resizeTextareas(root=document){
    root.querySelectorAll('textarea').forEach(el=>{
      el.style.height='auto';
      el.style.height=Math.max(el.scrollHeight,100)+'px';
    });
  }

  function rankInfo(points=0){
    let rank=1;
    let remaining=Math.max(0,Number(points)||0);

    while(rank<10){
      let need=Math.max(3,rank+2);

      if(remaining<need){
        return {rank,earned:remaining,required:need};
      }

      remaining-=need;
      rank++;
    }

    return {rank:10,earned:0,required:0};
  }

  function statInfo(name){
    let x=state.stats[name]||{level:1,train:0};
    let level=Math.max(1,Math.min(100,x.level||1));
    let remaining=Math.max(0,x.train||0);

    while(level<100){
      let need=100+(level-1)*25;

      if(remaining<need){
        return {level,earned:remaining,required:need};
      }

      remaining-=need;
      level++;
    }

    return {level:100,earned:0,required:0};
  }

  function period(freq){
    let d=new Date();

    if(freq==='Daily'){
      return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    }

    let u=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));
    let day=u.getUTCDay()||7;

    u.setUTCDate(u.getUTCDate()+4-day);

    let year=u.getUTCFullYear();
    let start=new Date(Date.UTC(year,0,1));
    let week=Math.ceil((((u-start)/86400000)+1)/7);

    return `${year}-W${String(week).padStart(2,'0')}`;
  }

  function isDone(a){
    return a.recurrence
      ? a.lastCompletedPeriod===period(a.recurrence)
      : !!a.isCompleted;
  }

  function modal(title,body,onSubmit){
    modalRoot.innerHTML=`
      <div class="modal">
        <form class="modalbox" id="pl-form">
          <h2>${esc(title)}</h2>
          ${body}
          <div class="modalfoot">
            <button type="button" class="btn secondary" data-close>Cancel</button>
            <button class="btn" type="submit">Save</button>
          </div>
        </form>
      </div>
    `;

    $('[data-close]',modalRoot).onclick=closeModal;

    $('#pl-form',modalRoot).onsubmit=e=>{
      e.preventDefault();
      onSubmit(new FormData(e.currentTarget));
    };

    resizeTextareas(modalRoot);
  }

  function closeModal(){
    modalRoot.innerHTML='';
  }

  function field(label,name,value='',type='text',extra=''){
    return `
      <label>${esc(label)}</label>
      <input
        name="${esc(name)}"
        type="${type}"
        value="${esc(value)}"
        ${extra}
      >
    `;
  }

  function area(label,name,value=''){
    return `
      <label>${esc(label)}</label>
      <textarea name="${esc(name)}">${esc(value)}</textarea>
    `;
  }

  function select(label,name,options,value){
    return `
      <label>${esc(label)}</label>
      <select name="${esc(name)}">
        ${options.map(o=>`
          <option ${o===value?'selected':''}>${esc(o)}</option>
        `).join('')}
      </select>
    `;
  }

  // -----------------------------------------------------
  // TASKS AND MISSIONS
  // -----------------------------------------------------

  function activityForm(kind,item){
    let a=item||{
      title:'',
      recurrence:kind==='Task'?'Daily':'One-time',
      dueDate:'',
      priority:'Medium',
      isCompleted:false,
      lastCompletedPeriod:''
    };

    let frequencies=['One-time','Daily','Weekly'];

    modal(
      `${item?'Edit':'New'} ${kind}`,
      `
        ${field('Name','title',a.title)}
        <div class="fieldrow">
          ${select('Frequency','recurrence',frequencies,a.recurrence||'One-time')}
          ${select('Priority','priority',['Low','Medium','High'],a.priority||'Medium')}
        </div>
        ${field('Deadline (optional)','dueDate',a.dueDate||'','date')}
        <p class="formhint">
          When you complete this ${kind.toLowerCase()}, you will choose the Train category and amount for that completion.
        </p>
      `,
      f=>{
        let title=f.get('title').trim();
        if(!title)return;

        let recurrence=f.get('recurrence');

        let updated={
          ...a,
          id:a.id||uid(),
          title,
          recurrence:recurrence==='One-time'?'':recurrence,
          dueDate:f.get('dueDate')||'',
          priority:f.get('priority'),
          isCompleted:a.recurrence!==recurrence?false:!!a.isCompleted,
          lastCompletedPeriod:a.recurrence!==recurrence
            ? ''
            : (a.lastCompletedPeriod||'')
        };

        delete updated.trainStat;
        delete updated.trainReward;

        let list=kind==='Task'?state.tasks:state.missions;
        let i=list.findIndex(x=>x.id===updated.id);

        if(i<0)list.push(updated);
        else list[i]=updated;

        save();
        closeModal();
        render();
      }
    );
  }

  function completeActivity(kind,id){
    let list=kind==='Task'?state.tasks:state.missions;
    let a=list.find(x=>x.id===id);

    if(!a||isDone(a))return;

    modal(
      `Complete ${kind}`,
      `
        ${select('Overall XP reward','awardXP',['Yes','No'],'Yes')}
        ${select('Train category','trainStat',['None',...STATS],'None')}
        ${field('Train amount','trainAmount',0,'number','min="0" max="1000" step="1"')}
        <p class="formhint">
          Choose whether to receive the 10 overall XP reward. Then choose your Train reward. Select None or enter 0 if you do not want Train.
        </p>
      `,
      f=>{
        const awardXP=f.get('awardXP')==='Yes';
        const stat=f.get('trainStat');
        const amount=clampInt(f.get('trainAmount'),0,1000);

        if(a.recurrence){
          a.lastCompletedPeriod=period(a.recurrence);
        } else {
          a.isCompleted=true;
        }

        if(awardXP)state.xp+=10;

        if(stat!=='None'&&amount>0&&STATS.includes(stat)){
          let x=state.stats[stat]||{level:1,train:0};

          if(statInfo(stat).level<100){
            x.train+=amount;
          }

          state.stats[stat]=x;
        }

        save();
        closeModal();
        render();
      }
    );
  }

  function deleteActivity(kind,id){
    if(!confirm('Delete this '+kind.toLowerCase()+'?'))return;

    let key=kind==='Task'?'tasks':'missions';
    state[key]=state[key].filter(x=>x.id!==id);

    save();
    render();
  }

  function activityPage(kind){
    let list=kind==='Task'?state.tasks:state.missions;

    return `
      <div class="topline">
        <h2>Your ${kind==='Task'?'Tasks':'Missions'}</h2>
        <button class="btn" data-add-activity="${kind}">+ Add ${kind}</button>
      </div>

      ${
        list.length
          ? list.map(a=>{
              let done=isDone(a);

              return `
                <div class="panel activity-card ${done?'completed':''}">
                  <div class="activity-main">
                    <h3>${esc(a.title)}</h3>

                    <span class="pill">${esc(a.recurrence||'One-time')}</span>

                    ${a.priority
                      ? `<span class="pill">${esc(a.priority)} priority</span>`
                      : ''
                    }

                    ${a.dueDate
                      ? `<span class="pill">Due ${esc(a.dueDate)}</span>`
                      : ''
                    }

                    <div class="sub small">
                      Train reward is chosen when completed
                    </div>

                    ${
                      done
                        ? '<div class="done small">✓ Completed for this period</div>'
                        : ''
                    }
                  </div>

                  <div class="activity-actions">
                    ${
                      done
                        ? ''
                        : `<button class="btn tiny" data-complete-activity="${kind}" data-id="${a.id}">Complete ${kind}</button>`
                    }

                    <button class="btn tiny secondary" data-edit-activity="${kind}" data-id="${a.id}">
                      Edit
                    </button>

                    <button class="btn tiny danger" data-delete-activity="${kind}" data-id="${a.id}">
                      Delete
                    </button>
                  </div>
                </div>
              `;
            }).join('')
          : `
            <div class="panel">
              <p class="empty">Nothing here yet. Add your first ${kind.toLowerCase()}.</p>
            </div>
          `
      }
    `;
  }

  // -----------------------------------------------------
  // HOME
  // -----------------------------------------------------

  function homePage(){
    let t=state.tasks.length;
    let m=state.missions.length;
    let c=state.confidants.length;
    let g=state.groups.length;
    let level=Math.floor(state.xp/100)+1;

    return `
      <div class="grid">
        <div class="metric">
          <span>PLAYER LEVEL</span>
          <b>${level}</b>
          <small class="sub">${state.xp%100}/100 XP</small>
        </div>

        <div class="metric">
          <span>TOTAL XP</span>
          <b>${state.xp}</b>
          <small class="sub">Experience</small>
        </div>

        <div class="metric">
          <span>TASKS</span>
          <b>${t}</b>
          <small class="sub">Total</small>
        </div>

        <div class="metric">
          <span>MISSIONS</span>
          <b>${m}</b>
          <small class="sub">Total</small>
        </div>

        <div class="metric">
          <span>CONFIDANTS</span>
          <b>${c}</b>
          <small class="sub">Relationships</small>
        </div>

        <div class="metric">
          <span>GROUPS</span>
          <b>${g}</b>
          <small class="sub">Group relationships</small>
        </div>
      </div>

      <div class="panel">
        <h2>EXPERIENCE</h2>
        <div class="bar">
          <i style="width:${state.xp%100}%"></i>
        </div>
        <div class="sub small">
          ${state.xp%100} / 100 XP to next player level
        </div>
        <div class="actions">
          <button class="btn tiny secondary" data-downgrade-xp>
            Downgrade XP
          </button>
        </div>
      </div>

      <div class="panel">
        <h2>YOUR JOURNEY</h2>
        <p class="note">
          Build your stats through Train rewards, strengthen individual Confidant relationships, and develop group relationships through shared hangouts.
        </p>
      </div>
    `;
  }

  // -----------------------------------------------------
  // STATS
  // -----------------------------------------------------

  function statsPage(){
    return `
      <h2>Social Stats</h2>

      ${STATS.map(s=>{
        let p=statInfo(s);
        let raw=state.stats[s]||{level:1,train:0};

        return `
          <div class="panel">
            <div class="statline">
              <b>${s}</b>
              <b>LEVEL ${p.level}</b>
            </div>

            ${
              p.required
                ? `
                  <div class="bar">
                    <i style="width:${Math.min(100,p.earned/p.required*100)}%"></i>
                  </div>
                  <div class="statline small sub">
                    <span>${p.earned} / ${p.required} Train to next level</span>
                    <span>${raw.train||0} total Train</span>
                  </div>
                `
                : '<span class="done small">MAXIMUM LEVEL</span>'
            }

            <div class="actions">
              <button
                class="btn tiny secondary"
                data-downgrade-stat="${s}"
                ${Number(raw.train||0)>0?'':'disabled'}
              >
                Downgrade Train
              </button>
            </div>
          </div>
        `;
      }).join('')}
    `;
  }

  // -----------------------------------------------------
  // CONFIDANTS AND GROUPS
  // -----------------------------------------------------

  function confPage(){
    return `
      <div class="topline">
        <h2>Your Confidants</h2>
        <button class="btn" data-add-confidant>+ Add Confidant</button>
      </div>

      ${
        state.confidants.length
          ? state.confidants.map(c=>{
              let p=rankInfo(c.progressPoints);

              return `
                <div class="panel">
                  <div class="topline">
                    <div class="grow">
                      <h3>${esc(c.name)}</h3>
                      <div class="sub small">${esc(c.description||'')}</div>
                    </div>
                    <b>RANK ${p.rank}</b>
                  </div>

                  <div class="bar">
                    <i style="width:${p.required?p.earned/p.required*100:100}%"></i>
                  </div>

                  <div class="sub small">
                    ${p.required?`${p.earned}/${p.required} points`:'MAX RANK'}
                    · ${c.hangouts.filter(h=>h.completedAt).length+(c.legacyHangoutsCompleted||0)} completed hangouts
                  </div>

                  <div class="actions">
                    <button class="btn tiny" data-open-conf="${c.id}">Open profile</button>
                    <button class="btn tiny secondary" data-edit-conf="${c.id}">Edit</button>
                    <button class="btn tiny secondary" data-downgrade-conf="${c.id}" ${c.progressPoints>0?'':'disabled'}>Downgrade</button>
                    <button class="btn tiny danger" data-delete-conf="${c.id}">Delete</button>
                  </div>
                </div>
              `;
            }).join('')
          : '<p class="empty">You have not added any Confidants yet.</p>'
      }

      <div class="panel">
        <h3>Group Confidants</h3>

        <div class="actions">
          <button class="btn" data-add-group ${state.confidants.length?'':'disabled'}>
            + Create group
          </button>
        </div>

        ${
          state.groups.length
            ? state.groups.map(g=>{
                let p=rankInfo(g.progressPoints);

                return `
                  <article class="item">
                    <div class="topline">
                      <b>${esc(g.name)}</b>
                      <b>RANK ${p.rank}</b>
                    </div>

                    <div class="bar">
                      <i style="width:${p.required?p.earned/p.required*100:100}%"></i>
                    </div>

                    <div class="sub small">
                      ${g.members.length} members ·
                      ${p.required?`${p.earned}/${p.required} points`:'MAX RANK'}
                    </div>

                    <div class="actions">
                      <button class="btn tiny" data-open-group="${g.id}">Open group</button>
                      <button class="btn tiny secondary" data-edit-group="${g.id}">Edit</button>
                      <button class="btn tiny secondary" data-downgrade-group="${g.id}" ${g.progressPoints>0?'':'disabled'}>Downgrade</button>
                      <button class="btn tiny danger" data-delete-group="${g.id}">Delete</button>
                    </div>
                  </article>
                `;
              }).join('')
            : '<p class="empty">No groups created yet.</p>'
        }
      </div>
    `;
  }

  function rankCard(label,points){
    let p=rankInfo(points);

    return `
      <div class="panel">
        <div class="statline">
          <b>${label}</b>
          <b>RANK ${p.rank}/10</b>
        </div>

        ${
          p.required
            ? `
              <div class="bar">
                <i style="width:${p.earned/p.required*100}%"></i>
              </div>
              <div class="sub small">
                ${p.earned} / ${p.required} points ·
                ${p.required-p.earned} more to Rank ${p.rank+1}
              </div>
            `
            : '<span class="done small">MAX RANK</span>'
        }
      </div>
    `;
  }

  function confProfile(c){
    let completed=c.hangouts.filter(h=>h.completedAt);

    return `
      <div class="topline">
        <button class="btn secondary tiny" data-back-conf>← Confidants</button>
        <button class="btn tiny secondary" data-edit-conf="${c.id}">Edit profile</button>
      </div>

      <div class="panel">
        <h2>${esc(c.name)}</h2>
        <b class="sub">${esc(c.description||'')}</b>
        <p>${esc(c.paragraph||'No story has been written yet.')}</p>
      </div>

      ${rankCard('CONFIDANT RANK',c.progressPoints)}

      <div class="actions">
        <button class="btn tiny secondary" data-downgrade-conf="${c.id}" ${c.progressPoints>0?'':'disabled'}>
          Downgrade Confidant
        </button>
      </div>

      <div class="panel">
        <div class="topline">
          <h3>HANGOUTS</h3>
          <button class="btn tiny" data-add-hangout="${c.id}">+ Plan hangout</button>
        </div>

        <p class="note">
          Create a plan, then record what happened, the Confidant points earned, and any overall XP reward when you complete it.
        </p>

        ${
          c.hangouts.filter(h=>!h.completedAt).map(h=>`
            <article class="item">
              <div class="activity-main">
                <b>${esc(h.plan)}</b>
              </div>
              <div class="actions">
                <button class="btn tiny" data-complete-hangout="${c.id}" data-id="${h.id}">Complete hangout</button>
                <button class="btn tiny secondary" data-edit-hangout="${c.id}" data-id="${h.id}">Edit plan</button>
                <button class="btn tiny danger" data-delete-hangout="${c.id}" data-id="${h.id}">Delete</button>
              </div>
            </article>
          `).join('')||'<p class="empty">No planned hangouts.</p>'
        }

        <h3 style="margin-top:18px">
          Completed hangouts (${completed.length+(c.legacyHangoutsCompleted||0)})
        </h3>

        ${
          completed.slice().reverse().map(h=>`
            <article class="item">
              <div class="sub small">${esc(new Date(h.completedAt).toLocaleString())}</div>
              <b>PLAN</b>
              <p>${esc(h.plan)}</p>
              <b>WHAT HAPPENED</b>
              <p>${esc(h.whatHappened||'No notes added.')}</p>
              <span class="pill">POINTS EARNED: ${h.pointsEarned||0}</span>
              <span class="pill">XP EARNED: ${h.overallXPEarned||0}</span>
              <div class="actions">
                <button class="btn tiny secondary" data-edit-hangout="${c.id}" data-id="${h.id}">
                  Edit record
                </button>
              </div>
            </article>
          `).join('')
        }
      </div>

      <div class="panel">
        <div class="topline">
          <h3>PERSONAL TASKS</h3>
          <button class="btn tiny" data-add-personal-task="${c.id}">+ Add</button>
        </div>

        ${
          c.tasks.length
            ? c.tasks.map(t=>`
              <article class="item">
                <div class="row" style="width:100%">
                  <input
                    type="checkbox"
                    data-toggle-personal="${c.id}"
                    data-id="${t.id}"
                    ${t.isCompleted?'checked':''}
                  >

                  <div class="grow">
                    <span class="${t.isCompleted?'done':''}">${esc(t.title)}</span>
                    ${t.isCompleted
                      ? '<div class="small done">Completed · +1 Confidant point · +10 XP</div>'
                      : ''
                    }
                  </div>

                  <button class="btn tiny secondary" data-edit-personal="${c.id}" data-id="${t.id}">
                    Edit
                  </button>

                  <button class="btn tiny danger" data-delete-personal="${c.id}" data-id="${t.id}">
                    Delete
                  </button>
                </div>
              </article>
            `).join('')
            : '<p class="empty">No personal tasks yet.</p>'
        }
      </div>
    `;
  }

  function groupProfile(g){
    let completed=g.hangouts.filter(h=>h.completedAt);

    return `
      <div class="topline">
        <button class="btn secondary tiny" data-back-group>← Confidants</button>
        <button class="btn tiny secondary" data-edit-group="${g.id}">Edit group</button>
      </div>

      ${rankCard(`${esc(g.name)} · GROUP RANK`,g.progressPoints)}

      <div class="actions">
        <button class="btn tiny secondary" data-downgrade-group="${g.id}" ${g.progressPoints>0?'':'disabled'}>
          Downgrade Group Rank
        </button>
      </div>

      <div class="panel">
        <h3>GROUP MEMBERS (${g.members.length})</h3>

        ${
          g.members.map(m=>{
            let c=state.confidants.find(x=>x.id===m.confidantID);
            let r=c?rankInfo(c.progressPoints):{rank:'?'};

            return `
              <article class="item">
                <b>${esc(c?.name||'Unknown Confidant')} · Rank ${r.rank}</b>
                <p class="note">${esc(m.story||'No group story has been added.')}</p>
              </article>
            `;
          }).join('')
        }
      </div>

      <div class="panel">
        <div class="topline">
          <h3>GROUP HANGOUTS</h3>
          <button class="btn tiny" data-add-group-hangout="${g.id}">
            + Plan group hangout
          </button>
        </div>

        <p class="note">
          Each completed hangout can award points to the group, points to every group member, and an overall XP reward.
        </p>

        ${
          g.hangouts.filter(h=>!h.completedAt).map(h=>`
            <article class="item">
              <div class="activity-main">
                <b>${esc(h.plan)}</b>
              </div>
              <div class="actions">
                <button class="btn tiny" data-complete-group-hangout="${g.id}" data-id="${h.id}">
                  Complete group hangout
                </button>
                <button class="btn tiny secondary" data-edit-group-hangout="${g.id}" data-id="${h.id}">
                  Edit plan
                </button>
                <button class="btn tiny danger" data-delete-group-hangout="${g.id}" data-id="${h.id}">
                  Delete
                </button>
              </div>
            </article>
          `).join('')||'<p class="empty">No planned group hangouts.</p>'
        }

        <h3 style="margin-top:18px">Completed group hangouts (${completed.length})</h3>

        ${
          completed.slice().reverse().map(h=>`
            <article class="item">
              <div class="sub small">${esc(new Date(h.completedAt).toLocaleString())}</div>
              <b>PLAN</b>
              <p>${esc(h.plan)}</p>
              <b>WHAT HAPPENED</b>
              <p>${esc(h.whatHappened||'No notes added.')}</p>
              <span class="pill">GROUP POINTS: ${h.groupPointsEarned||0}</span>
              <span class="pill">POINTS FOR EACH MEMBER: ${h.individualPointsEarned||0}</span>
              <span class="pill">XP EARNED: ${h.overallXPEarned||0}</span>
              <div class="actions">
                <button class="btn tiny secondary" data-edit-group-hangout="${g.id}" data-id="${h.id}">
                  Edit record
                </button>
              </div>
            </article>
          `).join('')
        }
      </div>
    `;
  }

  // -----------------------------------------------------
  // CONFIDANT AND GROUP FORMS
  // -----------------------------------------------------

  function confidantForm(c){
    modal(
      `${c?'Edit':'New'} Confidant`,
      `
        ${field("Confidant's name",'name',c?.name||'')}
        ${field('Short description','description',c?.description||'')}
        ${area('Their story','paragraph',c?.paragraph||'')}
      `,
      f=>{
        let name=f.get('name').trim();
        if(!name)return;

        if(c){
          Object.assign(c,{
            name,
            description:f.get('description').trim(),
            paragraph:f.get('paragraph').trim()
          });
        } else {
          state.confidants.push({
            id:uid(),
            name,
            description:f.get('description').trim(),
            paragraph:f.get('paragraph').trim(),
            tasks:[],
            progressPoints:0,
            hangouts:[],
            legacyHangoutsCompleted:0
          });
        }

        save();
        closeModal();
        render();
      }
    );
  }

  function groupForm(g){
    let selected=new Set((g?.members||[]).map(m=>m.confidantID));

    let body=`
      ${field('Group name','name',g?.name||'')}
      <label>Members and their group stories</label>

      ${
        state.confidants.map(c=>{
          let m=(g?.members||[]).find(x=>x.confidantID===c.id);

          return `
            <div class="panel" style="padding:10px">
              <div class="membercheck">
                <input type="checkbox" name="member" value="${c.id}" ${selected.has(c.id)?'checked':''}>
                <label>${esc(c.name)}</label>
              </div>

              <label class="small">Story for this member (optional)</label>
              <textarea name="story_${c.id}" style="min-height:55px">${esc(m?.story||'')}</textarea>
            </div>
          `;
        }).join('')
      }
    `;

    modal(
      `${g?'Edit':'Create'} Confidant Group`,
      body,
      f=>{
        let name=f.get('name').trim();
        let ids=f.getAll('member');

        if(!name||!ids.length)return;

        let members=ids.map(id=>({
          confidantID:id,
          story:String(f.get('story_'+id)||'').trim()
        }));

        if(g){
          Object.assign(g,{name,members});
        } else {
          state.groups.push({
            id:uid(),
            name,
            members,
            progressPoints:0,
            hangouts:[]
          });
        }

        save();
        closeModal();
        render();
      }
    );
  }

  function simplePlanForm(title,old,saveFn){
    modal(
      title,
      area('Plan','plan',old?.plan||''),
      f=>{
        let plan=f.get('plan').trim();
        if(!plan)return;

        saveFn(plan);
        closeModal();
        render();
      }
    );
  }

  // -----------------------------------------------------
  // DOWNGRADING PROGRESSION
  // -----------------------------------------------------

  function downgradeForm(title,progressLabel,current,onApply){
    const available=Math.max(0,Math.floor(Number(current)||0));

    if(!available){
      alert('There are no points available to remove.');
      return;
    }

    modal(
      title,
      `
        <p class="note">
          Current ${esc(progressLabel)}: <b>${available}</b>.
          This change is manual and will not alter your completed activities or hangout records.
        </p>

        ${field(`${progressLabel} to remove`,'amount',1,'number',`min="1" max="${available}" step="1" required`)}

        <label style="display:flex;align-items:center;gap:9px">
          <input type="checkbox" name="removeXP" value="yes">
          Also remove XP
        </label>

        ${field('XP amount to remove','xpAmount',0,'number',`min="0" max="${state.xp}" step="1"`)}

        <p class="formhint">
          XP is not automatically tied to Train or Confidant points, so enter the XP amount you want removed. Current XP: ${state.xp}.
        </p>
      `,
      f=>{
        const amount=clampInt(f.get('amount'),0,available);

        if(amount<=0){
          alert('Enter an amount greater than zero.');
          return;
        }

        const xpToRemove=f.get('removeXP')==='yes'
          ? clampInt(f.get('xpAmount'),0,state.xp)
          : 0;

        onApply(amount);
        state.xp=Math.max(0,state.xp-xpToRemove);

        save();
        closeModal();
        render();
      }
    );
  }

  function downgradeXPForm(){
    const available=Math.max(0,Math.floor(Number(state.xp)||0));

    if(!available){
      alert('There is no XP available to remove.');
      return;
    }

    modal(
      'Downgrade Overall XP',
      `
        <p class="note">Current overall XP: <b>${available}</b>.</p>
        ${field('XP to remove','amount',1,'number',`min="1" max="${available}" step="1" required`)}
        <p class="formhint">Removing XP can also lower your Player Level.</p>
      `,
      f=>{
        const amount=clampInt(f.get('amount'),0,available);

        if(amount<=0){
          alert('Enter an amount greater than zero.');
          return;
        }

        state.xp=Math.max(0,state.xp-amount);

        save();
        closeModal();
        render();
      }
    );
  }

  // -----------------------------------------------------
  // REGULAR HANGOUT COMPLETION AND XP
  // -----------------------------------------------------

  function completeHangoutForm(c,h){
    const oldXP=Math.max(0,Number(h.overallXPEarned||0));

    modal(
      'Complete Hangout',
      `
        <div class="panel">
          <b>PLAN</b>
          <p>${esc(h.plan)}</p>
        </div>

        ${area('What happened','what',h.whatHappened||'')}

        ${field(
          'Confidant points earned',
          'points',
          h.pointsEarned||0,
          'number',
          'min="0" max="500" step="1"'
        )}

        ${field(
          'Overall XP reward',
          'overallXP',
          oldXP,
          'number',
          'min="0" max="1000" step="1"'
        )}

        <p class="formhint">
          Choose how much overall XP this hangout awards. Enter 0 if you do not want to award XP.
        </p>
      `,
      f=>{
        let points=clampInt(f.get('points'),0,500);
        let newXP=clampInt(f.get('overallXP'),0,1000);

        if(!h.completedAt){
          c.progressPoints+=points;
          state.xp+=newXP;
        } else {
          c.progressPoints=Math.max(
            0,
            c.progressPoints-(h.pointsEarned||0)+points
          );

          state.xp=Math.max(0,state.xp-oldXP+newXP);
        }

        Object.assign(h,{
          whatHappened:f.get('what').trim(),
          pointsEarned:points,
          overallXPEarned:newXP,
          completedAt:h.completedAt||new Date().toISOString()
        });

        save();
        closeModal();
        render();
      }
    );
  }

  // -----------------------------------------------------
  // GROUP HANGOUT COMPLETION AND XP
  // -----------------------------------------------------

  function completeGroupHangoutForm(g,h){
    let memberNames=g.members
      .map(m=>state.confidants.find(c=>c.id===m.confidantID)?.name||'Unknown')
      .join(', ');

    const oldXP=Math.max(0,Number(h.overallXPEarned||0));

    modal(
      'Complete Group Hangout',
      `
        <div class="panel">
          <b>PLAN</b>
          <p>${esc(h.plan)}</p>
          <div class="note">Members: ${esc(memberNames)}</div>
        </div>

        ${area('What happened','what',h.whatHappened||'')}

        <div class="fieldrow">
          ${field('Points for the group','groupPoints',h.groupPointsEarned||0,'number','min="0" max="500" step="1"')}
          ${field('Points for each member','individualPoints',h.individualPointsEarned||0,'number','min="0" max="500" step="1"')}
        </div>

        ${field(
          'Overall XP reward',
          'overallXP',
          oldXP,
          'number',
          'min="0" max="1000" step="1"'
        )}

        <p class="note">
          Group points advance the group's independent rank. Individual points are awarded to every current group member.
        </p>

        <p class="formhint">
          Choose how much overall XP this group hangout awards. Enter 0 if you do not want to award XP.
        </p>
      `,
      f=>{
        let gp=clampInt(f.get('groupPoints'),0,500);
        let ip=clampInt(f.get('individualPoints'),0,500);
        let newXP=clampInt(f.get('overallXP'),0,1000);

        if(!h.completedAt){
          g.progressPoints+=gp;

          g.members.forEach(m=>{
            let c=state.confidants.find(x=>x.id===m.confidantID);
            if(c)c.progressPoints+=ip;
          });

          state.xp+=newXP;
        } else {
          g.progressPoints=Math.max(
            0,
            g.progressPoints-(h.groupPointsEarned||0)+gp
          );

          g.members.forEach(m=>{
            let c=state.confidants.find(x=>x.id===m.confidantID);

            if(c){
              c.progressPoints=Math.max(
                0,
                c.progressPoints-(h.individualPointsEarned||0)+ip
              );
            }
          });

          state.xp=Math.max(0,state.xp-oldXP+newXP);
        }

        Object.assign(h,{
          whatHappened:f.get('what').trim(),
          groupPointsEarned:gp,
          individualPointsEarned:ip,
          overallXPEarned:newXP,
          completedAt:h.completedAt||new Date().toISOString()
        });

        save();
        closeModal();
        render();
      }
    );
  }

  // -----------------------------------------------------
  // SETTINGS AND BACKUP
  // -----------------------------------------------------

  function settingsPage(){
    return `
      <div class="panel">
        <h2>Appearance</h2>
        <p class="note">
          Choose the main accent color for Phantom Life. Your choice is saved on this device and will remain after you close the app.
        </p>

        <div class="swatches">
          ${
            Object.entries(THEMES).map(([key,t])=>`
              <button
                type="button"
                class="swatch ${state.theme===key?'active':''}"
                data-theme="${key}"
              >
                <i style="background:${t.dark}"></i>
                <span>${t.name}</span>
                ${state.theme===key
                  ? '<span class="grow" style="text-align:right">✓</span>'
                  : ''
                }
              </button>
            `).join('')
          }
        </div>
      </div>
    `;
  }

  function applyTheme(){
    const t=THEMES[state.theme]||THEMES.purple;

    document.documentElement.style.setProperty('--purple',t.light);
    document.documentElement.style.setProperty('--purple2',t.dark);
  }

  function backupPage(){
    return `
      <div class="panel">
        <h2>Encrypted Backup</h2>

        <p class="note">
          Export an encrypted copy of your Phantom Life data to move it to another device. The password is required to restore it. Your data remains stored locally on this device unless you export it.
        </p>

        <button class="btn" id="export-backup">
          Export encrypted backup
        </button>

        <label>Restore from encrypted backup file</label>
        <input type="file" id="restore-file" accept="application/json,.json">

        <p class="note">
          Keep the backup file and password somewhere safe. Clearing website data can erase local progress.
        </p>
      </div>
    `;
  }

  // -----------------------------------------------------
  // RENDER
  // -----------------------------------------------------

  function render(){
    tabs.innerHTML=[
      ['home','Home'],
      ['tasks','Tasks'],
      ['missions','Missions'],
      ['stats','Stats'],
      ['confidants','Confidants'],
      ['settings','Settings'],
      ['backup','Backup']
    ].map(([k,v])=>`
      <button data-tab="${k}" class="${tab===k?'active':''}">
        ${v}
      </button>
    `).join('');

    if(activeConfidant){
      let c=state.confidants.find(x=>x.id===activeConfidant);

      if(!c){
        activeConfidant=null;
      } else {
        view.innerHTML=confProfile(c);
        resizeTextareas(view);
        return;
      }
    }

    if(activeGroup){
      let g=state.groups.find(x=>x.id===activeGroup);

      if(!g){
        activeGroup=null;
      } else {
        view.innerHTML=groupProfile(g);
        resizeTextareas(view);
        return;
      }
    }

    view.innerHTML=
      tab==='home' ? homePage()
      : tab==='tasks' ? activityPage('Task')
      : tab==='missions' ? activityPage('Mission')
      : tab==='stats' ? statsPage()
      : tab==='confidants' ? confPage()
      : tab==='settings' ? settingsPage()
      : backupPage();

    resizeTextareas(view);
  }

  function byId(list,id){
    return list.find(x=>x.id===id);
  }

  // -----------------------------------------------------
  // BUTTON ACTIONS
  // -----------------------------------------------------

  document.addEventListener('click',e=>{
    let b=e.target.closest('button');
    if(!b)return;

    if(b.dataset.theme&&THEMES[b.dataset.theme]){
      state.theme=b.dataset.theme;
      save();
      applyTheme();
      render();
      return;
    }

    if(b.dataset.tab){
      tab=b.dataset.tab;
      activeConfidant=null;
      activeGroup=null;
      render();
      return;
    }

    if(b.dataset.addActivity){
      activityForm(b.dataset.addActivity);
      return;
    }

    if(b.dataset.editActivity){
      let list=b.dataset.editActivity==='Task'?state.tasks:state.missions;
      activityForm(b.dataset.editActivity,byId(list,b.dataset.id));
      return;
    }

    if(b.dataset.deleteActivity){
      deleteActivity(b.dataset.deleteActivity,b.dataset.id);
      return;
    }

    if(b.dataset.completeActivity){
      completeActivity(b.dataset.completeActivity,b.dataset.id);
      return;
    }

    if(b.hasAttribute('data-downgrade-xp')){
      downgradeXPForm();
      return;
    }

    if(b.dataset.downgradeStat){
      let name=b.dataset.downgradeStat;
      let x=state.stats[name]||{level:1,train:0};

      downgradeForm(
        `Downgrade ${name}`,
        `${name} Train`,
        x.train||0,
        amount=>{
          x.train=Math.max(0,Number(x.train||0)-amount);
          state.stats[name]=x;
        }
      );

      return;
    }

    if(b.dataset.downgradeConf){
      let c=byId(state.confidants,b.dataset.downgradeConf);

      if(c){
        downgradeForm(
          `Downgrade ${c.name}`,
          `${c.name} Confidant points`,
          c.progressPoints,
          amount=>{
            c.progressPoints=Math.max(0,Number(c.progressPoints||0)-amount);
          }
        );
      }

      return;
    }

    if(b.dataset.downgradeGroup){
      let g=byId(state.groups,b.dataset.downgradeGroup);

      if(g){
        downgradeForm(
          `Downgrade ${g.name}`,
          `${g.name} group points`,
          g.progressPoints,
          amount=>{
            g.progressPoints=Math.max(0,Number(g.progressPoints||0)-amount);
          }
        );
      }

      return;
    }

    if(b.hasAttribute('data-add-confidant')){
      confidantForm(null);
      return;
    }

    if(b.dataset.editConf){
      confidantForm(byId(state.confidants,b.dataset.editConf));
      return;
    }

    if(b.dataset.deleteConf){
      if(confirm('Delete this Confidant? Groups will no longer include this member.')){
        state.confidants=state.confidants.filter(c=>c.id!==b.dataset.deleteConf);

        state.groups.forEach(g=>{
          g.members=g.members.filter(m=>m.confidantID!==b.dataset.deleteConf);
        });

        save();
        render();
      }

      return;
    }

    if(b.dataset.openConf){
      activeConfidant=b.dataset.openConf;
      render();
      return;
    }

    if(b.hasAttribute('data-back-conf')){
      activeConfidant=null;
      render();
      return;
    }

    if(b.hasAttribute('data-add-group')){
      groupForm(null);
      return;
    }

    if(b.dataset.editGroup){
      groupForm(byId(state.groups,b.dataset.editGroup));
      return;
    }

    if(b.dataset.deleteGroup){
      if(confirm('Delete this group?')){
        state.groups=state.groups.filter(g=>g.id!==b.dataset.deleteGroup);
        save();
        render();
      }

      return;
    }

    if(b.dataset.openGroup){
      activeGroup=b.dataset.openGroup;
      render();
      return;
    }

    if(b.hasAttribute('data-back-group')){
      activeGroup=null;
      render();
      return;
    }

    // Regular hangouts

    if(b.dataset.addHangout){
      let c=byId(state.confidants,b.dataset.addHangout);

      simplePlanForm('Plan Hangout',null,plan=>{
        c.hangouts.push({
          id:uid(),
          plan,
          whatHappened:'',
          pointsEarned:0,
          overallXPEarned:0,
          createdAt:new Date().toISOString(),
          completedAt:null
        });

        save();
      });

      return;
    }

    if(b.dataset.editHangout){
      let c=byId(state.confidants,b.dataset.editHangout);
      let h=byId(c.hangouts,b.dataset.id);

      if(h.completedAt){
        modal(
          'Edit Completed Hangout',
          `
            ${field('Plan','plan',h.plan)}
            ${area('What happened','what',h.whatHappened||'')}
            ${field('Points earned','points',h.pointsEarned||0,'number','min="0" max="500" step="1"')}
            ${field('Overall XP earned','overallXP',h.overallXPEarned||0,'number','min="0" max="1000" step="1"')}
          `,
          f=>{
            let pts=clampInt(f.get('points'),0,500);
            let newXP=clampInt(f.get('overallXP'),0,1000);
            let oldXP=Math.max(0,Number(h.overallXPEarned||0));

            c.progressPoints=Math.max(
              0,
              c.progressPoints-(h.pointsEarned||0)+pts
            );

            state.xp=Math.max(0,state.xp-oldXP+newXP);

            Object.assign(h,{
              plan:f.get('plan').trim(),
              whatHappened:f.get('what').trim(),
              pointsEarned:pts,
              overallXPEarned:newXP
            });

            save();
            closeModal();
            render();
          }
        );
      } else {
        simplePlanForm('Edit Hangout Plan',h,plan=>{
          h.plan=plan;
          save();
        });
      }

      return;
    }

    if(b.dataset.completeHangout){
      let c=byId(state.confidants,b.dataset.completeHangout);
      let h=byId(c.hangouts,b.dataset.id);

      completeHangoutForm(c,h);
      return;
    }

    if(b.dataset.deleteHangout){
      let c=byId(state.confidants,b.dataset.deleteHangout);

      if(confirm('Delete this hangout?')){
        let h=byId(c.hangouts,b.dataset.id);

        if(h?.completedAt){
          c.progressPoints=Math.max(
            0,
            c.progressPoints-(h.pointsEarned||0)
          );

          state.xp=Math.max(
            0,
            state.xp-(h.overallXPEarned||0)
          );
        }

        c.hangouts=c.hangouts.filter(x=>x.id!==b.dataset.id);

        save();
        render();
      }

      return;
    }

    // Personal Confidant tasks

    if(b.dataset.addPersonalTask){
      let c=byId(state.confidants,b.dataset.addPersonalTask);

      modal(
        'New Personal Task',
        field('Task name','title'),
        f=>{
          let title=f.get('title').trim();
          if(!title)return;

          c.tasks.push({
            id:uid(),
            title,
            isCompleted:false
          });

          save();
          closeModal();
          render();
        }
      );

      return;
    }

    if(b.dataset.editPersonal){
      let c=byId(state.confidants,b.dataset.editPersonal);
      let t=byId(c.tasks,b.dataset.id);

      modal(
        'Edit Personal Task',
        field('Task name','title',t.title),
        f=>{
          if(f.get('title').trim()){
            t.title=f.get('title').trim();
          }

          save();
          closeModal();
          render();
        }
      );

      return;
    }

    if(b.dataset.deletePersonal){
      let c=byId(state.confidants,b.dataset.deletePersonal);
      let t=byId(c.tasks,b.dataset.id);

      if(confirm('Delete this personal task?')){
        if(t.isCompleted){
          c.progressPoints=Math.max(0,c.progressPoints-1);
          state.xp=Math.max(0,state.xp-10);
        }

        c.tasks=c.tasks.filter(x=>x.id!==b.dataset.id);

        save();
        render();
      }

      return;
    }

    // Group hangouts

    if(b.dataset.addGroupHangout){
      let g=byId(state.groups,b.dataset.addGroupHangout);

      simplePlanForm('Plan Group Hangout',null,plan=>{
        g.hangouts.push({
          id:uid(),
          plan,
          whatHappened:'',
          groupPointsEarned:0,
          individualPointsEarned:0,
          overallXPEarned:0,
          createdAt:new Date().toISOString(),
          completedAt:null
        });

        save();
      });

      return;
    }

    if(b.dataset.editGroupHangout){
      let g=byId(state.groups,b.dataset.editGroupHangout);
      let h=byId(g.hangouts,b.dataset.id);

      if(h.completedAt){
        modal(
          'Edit Completed Group Hangout',
          `
            ${field('Plan','plan',h.plan)}
            ${area('What happened','what',h.whatHappened||'')}

            <div class="fieldrow">
              ${field('Group points','gp',h.groupPointsEarned||0,'number','min="0" max="500" step="1"')}
              ${field('Points for each member','ip',h.individualPointsEarned||0,'number','min="0" max="500" step="1"')}
            </div>

            ${field('Overall XP earned','overallXP',h.overallXPEarned||0,'number','min="0" max="1000" step="1"')}
          `,
          f=>{
            let gp=clampInt(f.get('gp'),0,500);
            let ip=clampInt(f.get('ip'),0,500);
            let newXP=clampInt(f.get('overallXP'),0,1000);
            let oldXP=Math.max(0,Number(h.overallXPEarned||0));

            g.progressPoints=Math.max(
              0,
              g.progressPoints-(h.groupPointsEarned||0)+gp
            );

            g.members.forEach(m=>{
              let c=byId(state.confidants,m.confidantID);

              if(c){
                c.progressPoints=Math.max(
                  0,
                  c.progressPoints-(h.individualPointsEarned||0)+ip
                );
              }
            });

            state.xp=Math.max(0,state.xp-oldXP+newXP);

            Object.assign(h,{
              plan:f.get('plan').trim(),
              whatHappened:f.get('what').trim(),
              groupPointsEarned:gp,
              individualPointsEarned:ip,
              overallXPEarned:newXP
            });

            save();
            closeModal();
            render();
          }
        );
      } else {
        simplePlanForm('Edit Group Hangout Plan',h,plan=>{
          h.plan=plan;
          save();
        });
      }

      return;
    }

    if(b.dataset.completeGroupHangout){
      let g=byId(state.groups,b.dataset.completeGroupHangout);
      let h=byId(g.hangouts,b.dataset.id);

      completeGroupHangoutForm(g,h);
      return;
    }

    if(b.dataset.deleteGroupHangout){
      let g=byId(state.groups,b.dataset.deleteGroupHangout);
      let h=byId(g.hangouts,b.dataset.id);

      if(confirm('Delete this group hangout?')){
        if(h?.completedAt){
          g.progressPoints=Math.max(
            0,
            g.progressPoints-(h.groupPointsEarned||0)
          );

          g.members.forEach(m=>{
            let c=byId(state.confidants,m.confidantID);

            if(c){
              c.progressPoints=Math.max(
                0,
                c.progressPoints-(h.individualPointsEarned||0)
              );
            }
          });

          state.xp=Math.max(
            0,
            state.xp-(h.overallXPEarned||0)
          );
        }

        g.hangouts=g.hangouts.filter(x=>x.id!==b.dataset.id);

        save();
        render();
      }

      return;
    }
  });

  // -----------------------------------------------------
  // CHANGE EVENTS
  // -----------------------------------------------------

  document.addEventListener('change',e=>{
    let x=e.target;

    if(x.dataset.togglePersonal){
      let c=byId(state.confidants,x.dataset.togglePersonal);
      let t=byId(c.tasks,x.dataset.id);

      if(t&&!t.isCompleted&&x.checked){
        t.isCompleted=true;
        c.progressPoints+=1;
        state.xp+=10;
      } else if(t&&t.isCompleted&&!x.checked){
        t.isCompleted=false;
        c.progressPoints=Math.max(0,c.progressPoints-1);
        state.xp=Math.max(0,state.xp-10);
      }

      save();
      render();
    }

    if(x.id==='restore-file'&&x.files?.[0]){
      restoreBackup(x.files[0]);
    }
  });

  // Expand text areas as the user types.
  document.addEventListener('input',e=>{
    if(e.target.matches('textarea')){
      e.target.style.height='auto';
      e.target.style.height=Math.max(e.target.scrollHeight,100)+'px';
    }
  });

  // -----------------------------------------------------
  // ENCRYPTED BACKUP
  // -----------------------------------------------------

  async function exportBackup(){
    let password=prompt('Choose a password for this encrypted backup (at least 8 characters):');

    if(!password||password.length<8){
      alert('Use a password with at least 8 characters.');
      return;
    }

    try {
      let enc=new TextEncoder();
      let salt=crypto.getRandomValues(new Uint8Array(16));
      let iv=crypto.getRandomValues(new Uint8Array(12));

      let keyMaterial=await crypto.subtle.importKey(
        'raw',
        enc.encode(password),
        'PBKDF2',
        false,
        ['deriveKey']
      );

      let key=await crypto.subtle.deriveKey(
        {
          name:'PBKDF2',
          salt,
          iterations:250000,
          hash:'SHA-256'
        },
        keyMaterial,
        {name:'AES-GCM',length:256},
        false,
        ['encrypt']
      );

      let cipher=await crypto.subtle.encrypt(
        {name:'AES-GCM',iv},
        key,
        enc.encode(JSON.stringify(state))
      );

      let toB64=a=>btoa(String.fromCharCode(...a));

      let payload={
        format:'phantom-life-encrypted-v1',
        salt:toB64(salt),
        iv:toB64(iv),
        data:toB64(new Uint8Array(cipher))
      };

      let blob=new Blob(
        [JSON.stringify(payload)],
        {type:'application/json'}
      );

      let url=URL.createObjectURL(blob);
      let a=document.createElement('a');

      a.href=url;
      a.download='phantom-life-backup.json';
      a.click();

      URL.revokeObjectURL(url);
    } catch(e){
      alert('Backup export failed: '+e.message);
    }
  }

  async function restoreBackup(file){
    let password=prompt('Enter the password used for this backup:');
    if(!password)return;

    try {
      let p=JSON.parse(await file.text());

      if(p.format!=='phantom-life-encrypted-v1'){
        throw Error('This file is not a Phantom Life encrypted backup.');
      }

      let fromB64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
      let enc=new TextEncoder();

      let km=await crypto.subtle.importKey(
        'raw',
        enc.encode(password),
        'PBKDF2',
        false,
        ['deriveKey']
      );

      let key=await crypto.subtle.deriveKey(
        {
          name:'PBKDF2',
          salt:fromB64(p.salt),
          iterations:250000,
          hash:'SHA-256'
        },
        km,
        {name:'AES-GCM',length:256},
        false,
        ['decrypt']
      );

      let plain=await crypto.subtle.decrypt(
        {name:'AES-GCM',iv:fromB64(p.iv)},
        key,
        fromB64(p.data)
      );

      let restored=JSON.parse(new TextDecoder().decode(plain));

      if(
        !restored||
        !Array.isArray(restored.confidants)||
        !Array.isArray(restored.groups)
      ){
        throw Error('Backup data is incomplete.');
      }

      state={...fresh(),...restored};

      save();

      activeConfidant=null;
      activeGroup=null;
      tab='home';

      alert('Backup restored.');
      render();
    } catch(e){
      alert('Could not restore backup. Check the password and file.');
    }
  }

  document.addEventListener('click',e=>{
    if(e.target.id==='export-backup'){
      exportBackup();
    }
  });

  // -----------------------------------------------------
  // START APP
  // -----------------------------------------------------

  applyTheme();
  render();

  if('serviceWorker' in navigator && location.protocol.startsWith('http')){
    navigator.serviceWorker
      .register('./sw.js')
      .catch(err=>console.warn('Service worker registration failed',err));
  }
})();
