/* PHANTOM LIFE — expanded web edition v15 */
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

  const css=`
  :root{color-scheme:dark;--bg:#100d18;--panel:#1b1628;--panel2:#241c35;--purple:#a78bfa;--purple2:#7c3aed;--muted:#b9b1c8;--line:#3b3150;--green:#6ee7b7;--red:#fca5a5}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:#f7f3ff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;overflow-wrap:anywhere}
  button,input,textarea,select{font:inherit}
  button{cursor:pointer}
  #pl-app{width:100%;max-width:900px;margin:auto;padding:18px 14px 90px}
  .top{text-align:center;padding:12px 0 18px}
  .top h1{font-size:30px;letter-spacing:2px;margin:0;font-weight:900}
  .top p{color:var(--muted);font-size:11px;letter-spacing:3px;margin:7px 0}
  .tabs{display:flex;gap:7px;overflow-x:auto;padding:8px 0 14px;position:sticky;top:0;background:var(--bg);z-index:5}
  .tabs button{white-space:nowrap;flex:none;border:1px solid var(--line);background:var(--panel);color:var(--muted);padding:10px 13px;border-radius:12px}
  .tabs button.active{background:var(--purple2);color:white;border-color:var(--purple2)}
  .panel{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:16px;margin:12px 0;min-width:0;max-width:100%}
  .panel h2,.panel h3{margin:0 0 12px}
  .muted,.sub{color:var(--muted)}
  .small{font-size:12px}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:10px}
  .metric{background:var(--panel2);border-radius:13px;padding:15px;text-align:center;min-width:0}
  .metric b{display:block;font-size:27px;color:var(--purple);margin:5px}
  .metric span{font-size:11px;color:var(--muted);font-weight:700}
  .bar{height:9px;background:#382d4b;border-radius:99px;overflow:hidden;margin:9px 0}
  .bar i{display:block;height:100%;background:var(--purple2);border-radius:99px}
  .row{display:flex;align-items:flex-start;gap:10px;min-width:0}
  .grow{flex:1;min-width:0}
  .item{padding:13px 0;border-bottom:1px solid var(--line);min-width:0}
  .item:last-child{border:0}
  .item h3{font-size:16px;margin:0 0 5px;overflow-wrap:anywhere}
  .actions{display:flex;gap:7px;flex-wrap:wrap;margin-top:9px;min-width:0}
  .btn{border:0;border-radius:10px;padding:10px 13px;background:var(--purple2);color:white;font-weight:700;max-width:100%}
  .btn.secondary{background:var(--panel2);border:1px solid var(--line);color:#eee}
  .btn.danger{background:#642d3a}
  .btn.tiny{padding:7px 10px;font-size:12px}
  .btn:disabled{opacity:.4;cursor:not-allowed}
  .pill{display:inline-block;background:#342749;color:#d7c8ff;padding:4px 8px;border-radius:99px;font-size:11px;margin:2px}
  .done{color:var(--green)}
  .overdue-text{color:#ff8585;font-weight:800}
  label{display:block;font-size:13px;color:var(--muted);margin:11px 0 5px}
  input,textarea,select{display:block;width:100%;min-width:0;max-width:100%;background:#110e19;color:white;border:1px solid var(--line);border-radius:9px;padding:11px}
  textarea{min-height:90px;resize:vertical;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}
  input[type=checkbox]{width:auto;flex:none;accent-color:var(--purple)}
  input[type=color]{height:44px;padding:4px}
  .fieldrow{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;min-width:0}
  .empty{color:var(--muted);padding:14px 0}
  .modal{position:fixed;inset:0;background:#000b;z-index:20;display:flex;align-items:flex-end;justify-content:center;padding:12px}
  .modalbox{background:var(--panel);border:1px solid var(--line);border-radius:18px 18px 12px 12px;padding:18px;width:min(100%,650px);max-height:90vh;overflow:auto;min-width:0}
  .modalbox h2{margin:0 0 12px}
  .modalfoot{display:flex;gap:8px;margin-top:16px}
  .modalfoot button{flex:1;min-width:0}
  .membercheck{display:flex;gap:9px;align-items:center;padding:8px 0}
  .membercheck label{margin:0;color:white}
  .topline{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;min-width:0;flex-wrap:wrap}
  .topline h2{margin:0}
  .note,.formhint{font-size:12px;color:var(--muted);line-height:1.5;margin:8px 0}
  .completed{opacity:.75}
  .statline{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}
  .swatches{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .swatch{display:flex;align-items:center;gap:10px;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--panel2);color:white;text-align:left;min-width:0}
  .swatch.active{border:2px solid var(--purple);padding:11px}
  .swatch i{width:28px;height:28px;border-radius:50%;display:block;flex:none;border:2px solid #ffffff55}
  .activity-list{display:flex;flex-direction:column;gap:12px;margin-top:12px}
  .task-section{border:1px solid var(--line);border-radius:14px;background:var(--panel);padding:12px;margin:0 0 10px}
  .task-section>summary{cursor:pointer;font-weight:800;list-style:none;padding:3px 0}
  .task-section>summary::-webkit-details-marker{display:none}
  .task-section>summary:before{content:'＋';display:inline-block;width:22px;color:var(--purple)}
  .task-section[open]>summary:before{content:'−'}
  .activity-card{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:14px;margin:0;width:100%;min-width:0;overflow:hidden}
  .activity-card.is-overdue{border:1px solid #d94b61;box-shadow:inset 3px 0 #e34d65}
  .activity-main{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;min-width:0}
  .activity-info{flex:1;min-width:0;overflow-wrap:anywhere}
  .activity-actions,.activity-controls{display:flex;flex-wrap:wrap;gap:7px;margin-top:10px;min-width:0}
  .activity-title{margin:0 0 7px;font-size:16px;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere}
  .activity-meta{display:flex;flex-wrap:wrap;gap:4px}
  .text-content,.item p,.panel p,.note{overflow-wrap:anywhere;word-break:normal;white-space:pre-wrap}
  .calendar-toolbar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:12px 0}
  .calendar-heading{font-size:19px;font-weight:800;min-width:0}
  .calendar-weekdays,.calendar-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}
  .calendar-weekdays div{text-align:center;color:var(--muted);font-size:11px;padding:8px 0}
  .calendar-day{background:var(--panel2);border:1px solid var(--line);border-radius:9px;min-height:92px;padding:5px;min-width:0;text-align:left;color:white;overflow:hidden}
  .calendar-day.outside{opacity:.38}
  .calendar-day.today{border:1px solid var(--purple)}
  .calendar-day.selected{outline:2px solid var(--purple);outline-offset:-2px}
  .day-number{font-size:12px;font-weight:800;margin-bottom:5px}
  .calendar-chip{display:block;font-size:10px;line-height:1.3;padding:3px 4px;margin:3px 0;border-radius:5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .calendar-chip.event{background:#49346a;color:#eee}
  .calendar-chip.tag{color:#17121f;font-weight:800}
  .calendar-chip.overdue-chip{background:#7d2939;color:white}
  .calendar-more{font-size:9px;color:var(--muted)}
  .calendar-legend{display:flex;gap:7px;flex-wrap:wrap;margin:10px 0}
  .weekday-options{background:var(--panel2);border:1px solid var(--line);border-radius:12px;padding:10px;margin-top:8px}
  .weekday-options[hidden]{display:none}
  .weekday-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 12px}
  .weekday-check{display:flex;align-items:center;gap:8px;padding:5px 0}
  .weekday-check label{margin:0;color:white}
  .train-reward-section{border:1px solid var(--line);border-radius:12px;padding:12px;margin-top:15px;background:var(--panel2)}
