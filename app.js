/* PHANTOM LIFE — expanded web edition v16 */
(() => {
  'use strict';

  const KEY = 'phantomLifeDataV1';
  const STATS = ['Knowledge','Guts','Proficiency','Kindness','Charm'];
  const WEEKDAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

  const THEMES = {
    purple:{name:'Purple',light:'#a78bfa',dark:'#7c3aed'},
    blue:{name:'Blue',light:'#7dd3fc',dark:'#0284c7'},
    green:{name:'Green',light:'#86efac',dark:'#16a34a'},
    red:{name:'Red',light:'#fca5a5',dark:'#dc2626'},
    pink:{name:'Pink',light:'#f9a8d4',dark:'#db2777'},
    orange:{name:'Orange',light:'#fdba74',dark:'#ea580c'}
  };

  const $ = (s,r=document)=>r.querySelector(s);
  const esc = s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uid = ()=>crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random().toString(16).slice(2)}`;

  const fresh = ()=>({
    xp:0,
    stats:Object.fromEntries(STATS.map(s=>[s,{level:1,train:0}])),
    tasks:[],
    missions:[],
    confidants:[],
    groups:[],
    calendarTags:[]
  });

  let state=fresh();

  try{
    const old=JSON.parse(localStorage.getItem(KEY)||'null');
    if(old&&typeof old==='object')state={...fresh(),...old};
  }catch(e){
    console.warn('Could not load saved data',e);
  }

  state.tasks=Array.isArray(state.tasks)?state.tasks:[];
  state.missions=Array.isArray(state.missions)?state.missions:[];
  state.calendarTags=Array.isArray(state.calendarTags)?state.calendarTags:[];

  state.confidants=Array.isArray(state.confidants)?state.confidants.map(c=>({
    ...c,
    id:c.id||uid(),
    name:c.name||'Confidant',
    description:c.description||'',
    paragraph:c.paragraph||c.story||'',
    tasks:Array.isArray(c.tasks)?c.tasks:[],
    progressPoints:Number(c.progressPoints??c.rankPoints??0),
    hangouts:Array.isArray(c.hangouts)?c.hangouts:[],
    legacyHangoutsCompleted:Number(c.legacyHangoutsCompleted||c.hangoutsCompleted||0)
  })):[ ];

  state.groups=Array.isArray(state.groups)?state.groups.map(g=>({
    ...g,
    id:g.id||uid(),
    name:g.name||'Confidant Group',
    members:Array.isArray(g.members)?g.members:[],
    progressPoints:Number(g.progressPoints||0),
    hangouts:Array.isArray(g.hangouts)?g.hangouts:[]
  })):[ ];

  state.confidants.forEach(c=>c.hangouts.forEach(h=>{
    h.xpEarned=Math.max(0,Number(h.xpEarned||0));
    h.trainRewards=cleanTrainRewards(h.trainRewards);
  }));

  state.groups.forEach(g=>g.hangouts.forEach(h=>{
    h.xpEarned=Math.max(0,Number(h.xpEarned||0));
    h.trainRewards=cleanTrainRewards(h.trainRewards);
  }));

  state.stats=state.stats&&typeof state.stats==='object'?state.stats:{};

  STATS.forEach(s=>{
    const v=state.stats[s];
    state.stats[s]=v&&typeof v==='object'
      ?{level:Number(v.level||1),train:Number(v.train||0)}
      :{level:Number(v||1),train:0};
  });

  state.xp=Math.max(0,Number(state.xp||0));
  state.theme=THEMES[state.theme]?state.theme:'purple';

  let tab='home',activeConfidant=null,activeGroup=null;
  let calendarCursor=new Date(),calendarSelectedDate=todayISO();

  function todayISO(){
    const d=new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }

  function dateUTC(s){
    if(!s)return NaN;
    const [y,m,d]=s.split('-').map(Number);
    return Date.UTC(y,m-1,d);
  }

  function daysBetween(a,b){
    return Math.round((dateUTC(b)-dateUTC(a))/86400000);
  }

  function overdue(a){
    if(a.recurrence==='Weekly'&&Array.isArray(a.weekdays)&&a.weekdays.length)return false;
    return !!a.dueDate&&a.dueDate<todayISO()&&!isDone(a);
  }

  function dateLabel(s){
    if(!s)return '';
    const [y,m,d]=s.split('-').map(Number);
    return new Date(y,m-1,d).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
  }

  function cleanTrainRewards(rewards){
    const result={};
    if(!rewards||typeof rewards!=='object')return result;

    STATS.forEach(s=>{
      const amount=Math.max(0,Math.min(1000,Math.floor(Number(rewards[s]||0))));
      if(amount>0)result[s]=amount;
    });

    return result;
  }

  function trainRewardFields(existing={}){
    const rewards=cleanTrainRewards(existing);

    return `
      <div class="train-reward-section">
        <b>Train rewards</b>
        <p class="formhint">Select as many stats as you want. Each selected stat has its own Train amount.</p>

        ${STATS.map(s=>`
          <div class="train-reward-row">
            <label class="train-check">
              <input type="checkbox" name="train_${s}" value="yes" ${rewards[s]?'checked':''}>
              <span>${s}</span>
            </label>
            <div class="train-amount">
              <input
                type="number"
                name="trainAmount_${s}"
                value="${rewards[s]||0}"
                min="0"
                max="1000"
                step="1"
                aria-label="${s} Train amount"
              >
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function readTrainRewards(formData){
    const rewards={};

    STATS.forEach(s=>{
      if(formData.get(`train_${s}`)!=='yes')return;

      const amount=Math.max(
        0,
        Math.min(1000,Math.floor(Number(formData.get(`trainAmount_${s}`)||0)))
      );

      if(amount>0)rewards[s]=amount;
    });

    return rewards;
  }

  function applyTrainRewardsChange(previous={},next={}){
    const oldRewards=cleanTrainRewards(previous);
    const newRewards=cleanTrainRewards(next);
    const applied={};

    STATS.forEach(s=>{
      let x=state.stats[s]||{level:1,train:0};

      x.train=Math.max(0,Number(x.train||0)-(oldRewards[s]||0));
      state.stats[s]=x;

      const amount=newRewards[s]||0;

      if(amount>0&&statInfo(s).level<100){
        x.train+=amount;
        applied[s]=amount;
      }

      state.stats[s]=x;
    });

    return applied;
  }

  function trainSummary(rewards){
    const r=cleanTrainRewards(rewards);
    return STATS.filter(s=>r[s]).map(s=>`${s} +${r[s]}`).join(' · ');
  }
