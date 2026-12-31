/* PHANTOM LIFE — expanded web edition v24 */
(() => {
  'use strict';

  const KEY = 'phantomLifeDataV1';
  const STATS = ['Knowledge','Guts','Proficiency','Kindness','Charm'];
  const WEEKDAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const DEADLINE_TYPES = [
    {value:'OnDate',label:'On the Date'},
    {value:'UntilDate',label:'Until the Date'}
  ];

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
    calendarTags:[],
    school:{schoolDays:[1,2,3,4,5],subjects:[],timetable:{}}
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

  function normalizeDeadlineType(value){
    return value==='OnDate'?'OnDate':'UntilDate';
  }

  function normalizePlanTask(task,parentHasDeadline=false){
    const t=task&&typeof task==='object'?task:{};
    const recurrence=parentHasDeadline?'Deadline':(t.recurrence==='Deadline'?'Deadline':'One-time');

    return {
      ...t,
      id:t.id||uid(),
      title:String(t.title||''),
      recurrence,
      dueDate:recurrence==='Deadline'?String(t.dueDate||''):'',
      deadlineType:normalizeDeadlineType(t.deadlineType),
      multiComplete:!!t.multiComplete,
      requiredCompletions:t.multiComplete
        ?Math.max(2,Math.min(30,Math.floor(Number(t.requiredCompletions||2))))
        :1,
      isCompleted:!!t.isCompleted,
      completionSteps:Array.isArray(t.completionSteps)?t.completionSteps:[],
      completionCount:Array.isArray(t.completionSteps)
        ?t.completionSteps.length
        :Math.max(0,Number(t.completionCount||0)),
      xpEarned:Math.max(0,Number(t.xpEarned||0)),
      lastTrainRewards:cleanTrainRewards(t.lastTrainRewards)
    };
  }

  // Missions support only One-time and Deadline schedules.
  // Existing deadlines default to "Until the Date" to preserve early completion.
  state.missions.forEach(a=>{
    if(!['','Deadline',undefined,null].includes(a.recurrence)){
      a.recurrence=a.dueDate?'Deadline':'';
      delete a.weekdays;
    }
  });

  state.tasks.forEach(a=>{
    if(a.recurrence==='Deadline')a.deadlineType=normalizeDeadlineType(a.deadlineType);
  });

  state.missions.forEach(a=>{
    if(a.recurrence==='Deadline')a.deadlineType=normalizeDeadlineType(a.deadlineType);
    a.planTasks=(Array.isArray(a.planTasks)?a.planTasks:[])
      .map(t=>normalizePlanTask(t,a.recurrence==='Deadline'));
  });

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
    hangouts:Array.isArray(g.hangouts)?g.hangouts:[],
  })):[ ];

  state.confidants.forEach(c=>c.hangouts.forEach(h=>{
    h.xpEarned=Math.max(0,Number(h.xpEarned||0));
    h.trainRewards=cleanTrainRewards(h.trainRewards);
    if(typeof h.dueDate!=='string')h.dueDate='';
  }));

  state.groups.forEach(g=>g.hangouts.forEach(h=>{
    h.xpEarned=Math.max(0,Number(h.xpEarned||0));
    h.trainRewards=cleanTrainRewards(h.trainRewards);
    if(typeof h.dueDate!=='string')h.dueDate='';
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

  state.school=state.school&&typeof state.school==='object'?state.school:{schoolDays:[1,2,3,4,5],subjects:[],timetable:{}};
  state.school.schoolDays=Array.isArray(state.school.schoolDays)?state.school.schoolDays:[1,2,3,4,5];
  state.school.subjects=Array.isArray(state.school.subjects)?state.school.subjects:[];
  state.school.timetable=state.school.timetable&&typeof state.school.timetable==='object'?state.school.timetable:{};
  state.school.subjects=state.school.subjects.map(s=>({
    ...s,id:s.id||uid(),name:String(s.name||'Subject'),teacher:String(s.teacher||''),
    homework:Array.isArray(s.homework)?s.homework:[],exams:Array.isArray(s.exams)?s.exams:[],studyDays:Array.isArray(s.studyDays)?s.studyDays:[]
  }));
  state.school.subjects.forEach(s=>{
    s.homework=s.homework.map(t=>normalizeSchoolTask(t,false));
    s.studyDays=s.studyDays.map(t=>normalizeSchoolTask(t,true));
    s.exams=s.exams.map(x=>({...x,id:x.id||uid(),name:String(x.name||''),date:String(x.date||''),material:String(x.material||'')}));
  });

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

  function canCompleteDeadline(a){
    if(!a||a.recurrence!=='Deadline')return true;

    // Legacy deadline records without dates remain usable.
    if(!a.dueDate)return true;

    const today=todayISO();
    const rule=normalizeDeadlineType(a.deadlineType);

    if(rule==='OnDate')return today===a.dueDate;
    return today<=a.dueDate;
  }

  function deadlineRestrictionText(a){
    if(!a||a.recurrence!=='Deadline'||!a.dueDate)return '';

    const today=todayISO();
    const rule=normalizeDeadlineType(a.deadlineType);

    if(rule==='OnDate'){
      if(today<a.dueDate)return `Available only on ${dateLabel(a.dueDate)}.`;
      if(today>a.dueDate)return `The completion date (${dateLabel(a.dueDate)}) has passed.`;
      return 'This item can only be completed today.';
    }

    if(today>a.dueDate)return `The deadline (${dateLabel(a.dueDate)}) has passed.`;
    return `Can be completed any time up to ${dateLabel(a.dueDate)}.`;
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
              <input type="number" name="trainAmount_${s}" value="${rewards[s]||0}" min="0" max="1000" step="1" aria-label="${s} Train amount">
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

      const amount=Math.max(0,Math.min(1000,Math.floor(Number(formData.get(`trainAmount_${s}`)||0))));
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
  .item.is-overdue{border-left:3px solid #e34d65;padding-left:10px}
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
  .activity-section{border:1px solid var(--line);border-radius:14px;background:var(--panel);overflow:hidden;margin:12px 0}
  .activity-section>summary{cursor:pointer;list-style:none;padding:13px 15px;font-weight:800;background:var(--panel2);display:flex;justify-content:space-between;gap:10px}
  .activity-section>summary::-webkit-details-marker{display:none}
  .activity-section>summary:after{content:"＋";color:var(--purple);font-weight:900}
  .activity-section[open]>summary:after{content:"−"}
  .activity-section-content{padding:0 12px}
  .completion-progress{font-size:12px;color:var(--muted);margin-top:7px}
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
  .train-reward-section>p{margin-top:5px}
  .train-reward-row{display:grid;grid-template-columns:1fr minmax(90px,130px);align-items:center;gap:12px;padding:6px 0;border-top:1px solid var(--line)}
  .train-check{display:flex;align-items:center;gap:9px;margin:0;color:white}
  .train-amount input{padding:8px}
  .mission-plan-task{background:var(--panel2);border:1px solid var(--line);border-radius:12px;padding:12px;margin:10px 0}
  .mission-plan-task>[hidden]{display:none!important}
  .mission-plan-task .fieldrow{margin-top:4px}
  .mission-plan-task .plan-task-deadline-fields[hidden]{display:none}
  .plan-task-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
  .plan-task-heading b{font-size:13px}
  .plan-task-list{margin-top:10px}
  .plan-task-controls{display:flex;flex-wrap:wrap;gap:7px;margin-top:9px}
  .deadline-rule{font-size:11px;color:var(--muted);margin-top:5px}
  .school-period{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:10px 0;border-bottom:1px solid var(--line)}
  .school-period .period-subject{grid-column:1/-1}
  .school-day-card{background:var(--panel2);border:1px solid var(--line);border-radius:12px;padding:12px;margin:10px 0}
  .school-calendar-event{border-left:3px solid var(--purple);padding:9px 10px;margin:8px 0;background:var(--panel2);border-radius:8px}
  @media(max-width:480px){
    #pl-app{padding-left:11px;padding-right:11px}
    .activity-main{display:block}
    .fieldrow{grid-template-columns:1fr}
    .calendar-day{min-height:72px;padding:3px}
    .calendar-chip{font-size:9px;padding:2px}
    .day-number{font-size:11px}
  }
  @media(min-width:650px){
    .modal{align-items:center}
    .modalbox{border-radius:18px}
    .top h1{font-size:36px}
  }
  `;

  const style=document.createElement('style');
  style.textContent=css;
  document.head.appendChild(style);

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

  const view=$('#view'),tabs=$('#tabs'),modalRoot=$('#modal-root');

  function save(){
    localStorage.setItem(KEY,JSON.stringify(state));
  }

  function rankInfo(points=0){
    let rank=1,remaining=Math.max(0,Number(points)||0);
    while(rank<10){
      let need=Math.max(3,rank+2)*2;
      if(remaining<need)return{rank,earned:remaining,required:need};
      remaining-=need;
      rank++;
    }
    return{rank:10,earned:0,required:0};
  }

  function statInfo(name){
    let x=state.stats[name]||{level:1,train:0};
    let level=Math.max(1,Math.min(100,x.level||1));
    let remaining=Math.max(0,x.train||0);
    while(level<100){
      let need=100+(level-1)*25;
      if(remaining<need)return{level,earned:remaining,required:need};
      remaining-=need;
      level++;
    }
    return{level:100,earned:0,required:0};
  }

  function period(freq){
    let d=new Date();
    if(freq==='Daily')return todayISO();
    let u=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));
    let day=u.getUTCDay()||7;
    u.setUTCDate(u.getUTCDate()+4-day);
    let year=u.getUTCFullYear();
    let week=Math.ceil((((u-Date.UTC(year,0,1))/86400000)+1)/7);
    return `${year}-W${String(week).padStart(2,'0')}`;
  }

  function sundayWeekPeriod(date=new Date()){
    const start=new Date(date.getFullYear(),date.getMonth(),date.getDate());
    start.setDate(start.getDate()-start.getDay());
    return `sun-${start.getFullYear()}-${String(start.getMonth()+1).padStart(2,'0')}-${String(start.getDate()).padStart(2,'0')}`;
  }

  function activityPeriod(a){
    if(a.recurrence==='Daily')return period('Daily');
    if(a.recurrence==='Weekly')return isSpecificWeekdayTask(a)?sundayWeekPeriod():period('Weekly');
    return 'once';
  }

  state.tasks.forEach(a=>{
    if(!isSpecificWeekdayTask(a))return;
    const oldWeek=period('Weekly'),newWeek=activityPeriod(a);
    if(a.lastCompletedPeriod===oldWeek)a.lastCompletedPeriod=newWeek;
    if(a.lastSkippedPeriod===oldWeek)a.lastSkippedPeriod=newWeek;
    if(a.completionPeriod===oldWeek)a.completionPeriod=newWeek;
  });

  function isDone(a){
    if(a.recurrence==='Daily'||a.recurrence==='Weekly'){
      const key=activityPeriod(a);
      return a.lastCompletedPeriod===key||a.lastSkippedPeriod===key;
    }
    return !!a.isCompleted;
  }

  function taskProgress(a){
    const key=activityPeriod(a);
    if(a.completionPeriod!==key){
      a.completionPeriod=key;
      a.completionCount=0;
      a.completionSteps=[];
      a.completedWeekdays=[];
    }
    a.completionSteps=Array.isArray(a.completionSteps)?a.completionSteps:[];
    a.completionCount=a.completionSteps.length||Math.max(0,Number(a.completionCount||0));
    a.completedWeekdays=Array.isArray(a.completedWeekdays)?a.completedWeekdays:[];
    return {count:a.completionCount,steps:a.completionSteps,weekdays:a.completedWeekdays,key};
  }

  function requiredCompletions(a){
    if(a.multiComplete&&a.recurrence!=='Weekly'&&Number(a.requiredCompletions)>1)return Math.max(2,Math.min(30,Math.floor(Number(a.requiredCompletions))));
    if(a.recurrence==='Weekly'&&!isSpecificWeekdayTask(a)&&a.multiComplete&&Number(a.requiredCompletions)>1)return Math.max(2,Math.min(30,Math.floor(Number(a.requiredCompletions))));
    if(isSpecificWeekdayTask(a))return Math.max(1,a.weekdays.length);
    return 1;
  }

  function isSpecificWeekdayTask(a){
    return a.recurrence==='Weekly'&&Array.isArray(a.weekdays)&&a.weekdays.length>0;
  }

  function todayWeekday(){return new Date().getDay();}

  function todayWasSkipped(a){
    return Array.isArray(a.skippedDates)&&a.skippedDates.includes(todayISO());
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

    modalRoot.querySelectorAll('textarea').forEach(t=>{
      const r=()=>{
        t.style.height='auto';
        t.style.height=Math.max(t.scrollHeight,90)+'px';
      };
      t.addEventListener('input',r);
      r();
    });
  }

  function closeModal(){
    modalRoot.innerHTML='';
  }

  function field(label,name,value='',type='text',extra=''){
    return `<label>${esc(label)}</label><input name="${esc(name)}" type="${type}" value="${esc(value)}" ${extra}>`;
  }

  function area(label,name,value=''){
    return `<label>${esc(label)}</label><textarea name="${esc(name)}">${esc(value)}</textarea>`;
  }

  function select(label,name,options,value){
    return `<label>${esc(label)}</label><select name="${esc(name)}">${options.map(o=>{
      let v=typeof o==='object'?o.value:o;
      let text=typeof o==='object'?o.label:o;
      return `<option value="${esc(v)}" ${v===value?'selected':''}>${esc(text)}</option>`;
    }).join('')}</select>`;
  }

  function weekdayFields(selected=[]){
    return `
      <div class="weekday-options" id="weekday-options" ${selected.length||!selected?'':'hidden'}>
        <b>Repeat on these weekdays</b>
        <p class="formhint">Select one or more days. The task will appear on these days every week in your Calendar.</p>
        <div class="weekday-grid">
          ${WEEKDAYS.map((day,i)=>`
            <div class="weekday-check">
              <input type="checkbox" name="weekday" value="${i}" ${selected.includes(i)?'checked':''}>
              <label>${day}</label>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function deadlineTypeField(value='UntilDate'){
    return select('Deadline rule','deadlineType',DEADLINE_TYPES,normalizeDeadlineType(value));
  }

  function planTaskEditorMarkup(task,index,parentHasDeadline){
    const t=task||{};
    const recurrence=parentHasDeadline?'Deadline':(t.recurrence==='Deadline'?'Deadline':'One-time');

    return `
      <div class="mission-plan-task" data-plan-task-id="${esc(t.id||'')}">
        <div class="plan-task-heading">
          <b>Plan task ${index+1}</b>
          <button type="button" class="btn tiny danger" data-remove-plan-task-row="${index}">Remove</button>
        </div>
        ${field('Plan task name','planTaskTitle',t.title||'')}
        ${parentHasDeadline
          ?`<div class="deadline-rule">Deadline (required because the parent mission has a deadline)</div><input type="hidden" name="planTaskRecurrence" value="Deadline">`
          :select('Plan task type','planTaskRecurrence',[{value:'One-time',label:'One-time'},{value:'Deadline',label:'Deadline'}],recurrence)}
        <div class="plan-task-deadline-fields" ${recurrence==='Deadline'?'':'hidden'}>
          ${field('Plan task due date','planTaskDueDate',t.dueDate||'','date')}
          ${select('Deadline rule','planTaskDeadlineType',DEADLINE_TYPES,normalizeDeadlineType(t.deadlineType))}
        </div>
        <div class="weekday-options">
          <label class="membercheck">
            <input type="checkbox" name="planTaskMultiComplete" value="yes" ${t.multiComplete?'checked':''}>
            <span>Require multiple completions</span>
          </label>
          <div class="plan-task-count-wrap">
            ${field('Number of completions','planTaskRequiredCompletions',t.requiredCompletions||2,'number','min="2" max="30" step="1"')}
          </div>
          <p class="formhint">The plan task is completed after all required completion buttons have been pressed.</p>
        </div>
      </div>
    `;
  }

  function collectPlanTaskEditor(root,parentHasDeadline){
    return Array.from(root.querySelectorAll('.mission-plan-task')).map(el=>{
      const get=name=>el.querySelector(`[name="${name}"]`);
      const title=String(get('planTaskTitle')?.value||'').trim();
      const recurrence=parentHasDeadline
        ?'Deadline'
        :(get('planTaskRecurrence')?.value==='Deadline'?'Deadline':'One-time');
      const multiComplete=get('planTaskMultiComplete')?.checked||false;
      const requiredCompletions=multiComplete
        ?Math.max(2,Math.min(30,Math.floor(Number(get('planTaskRequiredCompletions')?.value||2))))
        :1;

      return {
        id:el.dataset.planTaskId||uid(),
        title,
        recurrence,
        dueDate:recurrence==='Deadline'?String(get('planTaskDueDate')?.value||''):'',
        deadlineType:normalizeDeadlineType(get('planTaskDeadlineType')?.value),
        multiComplete,
        requiredCompletions
      };
    }).filter(t=>t.title);
  }

  function activityForm(kind,item){
    let a=item||{
      title:'',recurrence:kind==='Task'?'Daily':'One-time',dueDate:'',deadlineType:'UntilDate',priority:'Medium',
      isCompleted:false,lastCompletedPeriod:'',weekdays:[],multiComplete:false,requiredCompletions:2,
      planTasks:[]
    };

    const existingWeekdays=Array.isArray(a.weekdays)?a.weekdays:[];
    let recurrenceValue=isSpecificWeekdayTask(a)?'Weekly-specific':(a.recurrence||'One-time');
    if(kind==='Mission'&&!['One-time','Deadline'].includes(recurrenceValue))recurrenceValue=a.dueDate?'Deadline':'One-time';

    const recurrenceOptions=kind==='Task'?[
      {value:'One-time',label:'One-time'},
      {value:'Daily',label:'Daily'},
      {value:'Weekly',label:'Weekly'},
      {value:'Weekly-specific',label:'Weekly (specific weekdays)'},
      {value:'Deadline',label:'Deadline'},
      ...(!item?[{value:'Completed',label:'Completed'}]:[])
    ]:[{value:'One-time',label:'One-time'},{value:'Deadline',label:'Deadline'}];

    let readPlanTaskEditor=()=>[];

    modal(`${item?'Edit':'New'} ${kind}`,`
      ${field('Name','title',a.title)}
      <div class="fieldrow">
        ${select(kind==='Task'?'Task type':'Mission type','recurrence',recurrenceOptions,recurrenceValue)}
        ${select('Priority','priority',['Low','Medium','High'],a.priority||'Medium')}
      </div>
      ${kind==='Task'?weekdayFields(existingWeekdays):''}
      <div id="deadline-field">
        ${field('Deadline date','dueDate',a.dueDate||'','date')}
        ${deadlineTypeField(a.deadlineType||'UntilDate')}
      </div>
      ${kind==='Task'?area('Description (optional)','description',a.description||''):`
        ${area('Plan (optional)','plan',a.plan||'')}
        ${area('Description (optional)','description',a.description||'')}
        ${item&&isDone(a)?area('What happened?','whatHappened',a.whatHappened||''):''}
        <div class="panel">
          <div class="topline">
            <div><b>MISSION PLAN TASKS</b><p class="formhint">Add smaller tasks that belong to this mission. Every deadline plan task has its own due date.</p></div>
            <button type="button" class="btn tiny" id="add-mission-plan-task">+ Add plan task</button>
          </div>
          <div id="mission-plan-task-list" class="plan-task-list"></div>
        </div>
      `}
      ${kind==='Task'?`
        <div id="multi-complete-fields" class="weekday-options">
          <label class="membercheck"><input type="checkbox" name="multiComplete" value="yes" ${a.multiComplete?'checked':''}> <span>Require multiple completions</span></label>
          <p class="formhint">The task will only be completed, and rewards will only be given, after every required completion button has been pressed.</p>
          ${field('Number of completions','requiredCompletions',a.requiredCompletions||2,'number','min="2" max="30" step="1"')}
          <p class="formhint">Weekly (specific weekdays) automatically uses one completion button for each selected weekday.</p>
        </div>
      `:''}
      <p class="formhint">
        Choose the Train reward when you complete this ${kind.toLowerCase()}.
        Missions can award overall XP at completion.
        ${kind==='Task'&&!item?' Choosing Completed will open the completion menu immediately after creating the task.':''}
      </p>
    `,f=>{
      let title=(f.get('title')||'').trim();
      if(!title)return;

      let selected=f.get('recurrence');
      const completedImmediately=kind==='Task'&&!item&&selected==='Completed';
      const newSpecific=kind==='Task'&&selected==='Weekly-specific';
      let recurrence=selected==='One-time'||selected==='Completed'?'':newSpecific?'Weekly':selected;
      let weekdays=newSpecific?f.getAll('weekday').map(Number).filter(n=>Number.isInteger(n)&&n>=0&&n<=6):[];

      if(newSpecific&&!weekdays.length){alert('Select at least one weekday for this weekly task.');return;}

      let dueDate=f.get('dueDate')||'';
      if(selected==='Deadline'&&!dueDate){alert('Choose a deadline date.');return;}
      if(a.recurrence==='Deadline'&&selected!=='Deadline')dueDate='';

      const deadlineType=normalizeDeadlineType(f.get('deadlineType'));
      let multiComplete=kind==='Task'&&f.get('multiComplete')==='yes'&&!newSpecific;
      let requiredCompletions=multiComplete
        ?Math.max(2,Math.min(30,Math.floor(Number(f.get('requiredCompletions')||2))))
        :1;

      let scheduleChanged=
        a.recurrence!==recurrence||
        JSON.stringify((a.weekdays||[]).slice().sort())!==JSON.stringify(weekdays.slice().sort())||
        a.dueDate!==dueDate||
        (recurrence==='Deadline'&&normalizeDeadlineType(a.deadlineType)!==deadlineType)||
        !!a.multiComplete!==multiComplete||
        Number(a.requiredCompletions||1)!==requiredCompletions;

      let planTasks=[];
      if(kind==='Mission'){
        planTasks=readPlanTaskEditor();
        for(const t of planTasks){
          if(t.recurrence==='Deadline'&&!t.dueDate){
            alert(`Choose an independent due date for plan task "${t.title}".`);
            return;
          }
        }

        planTasks=planTasks.map(t=>{
          const previous=byId(a.planTasks,t.id);
          const changed=!previous||
            previous.recurrence!==t.recurrence||
            previous.dueDate!==t.dueDate||
            normalizeDeadlineType(previous.deadlineType)!==t.deadlineType||
            !!previous.multiComplete!==t.multiComplete||
            Number(previous.requiredCompletions||1)!==t.requiredCompletions;

          return {
            ...(previous||{}),
            ...t,
            isCompleted:changed?false:!!previous.isCompleted,
            completionPeriod:changed?'':(previous.completionPeriod||''),
            completionCount:changed?0:Number(previous.completionCount||0),
            completionSteps:changed?[]:(Array.isArray(previous.completionSteps)?previous.completionSteps:[]),
            completedWeekdays:changed?[]:(Array.isArray(previous.completedWeekdays)?previous.completedWeekdays:[]),
            xpEarned:Math.max(0,Number(previous.xpEarned||0)),
            lastTrainRewards:cleanTrainRewards(previous.lastTrainRewards)
          };
        });
      }

      let updated={
        ...a,
        id:a.id||uid(),
        title,
        recurrence,
        weekdays,
        dueDate,
        deadlineType,
        priority:f.get('priority'),
        multiComplete,
        requiredCompletions,
        description:String(f.get('description')||'').trim(),
        ...(kind==='Mission'?{
          plan:String(f.get('plan')||'').trim(),
          planTasks
        }:{}),
        ...(kind==='Mission'&&isDone(a)?{
          whatHappened:String(f.get('whatHappened')||'').trim()
        }:{}),
        isCompleted:scheduleChanged?false:!!a.isCompleted,
        lastCompletedPeriod:scheduleChanged?'':(a.lastCompletedPeriod||''),
        lastSkippedPeriod:scheduleChanged?'':(a.lastSkippedPeriod||''),
        skippedDates:scheduleChanged?[]:(Array.isArray(a.skippedDates)?a.skippedDates:[]),
        completionPeriod:scheduleChanged?'':(a.completionPeriod||''),
        completionCount:scheduleChanged?0:Number(a.completionCount||0),
        completionSteps:scheduleChanged?[]:(Array.isArray(a.completionSteps)?a.completionSteps:[]),
        completedWeekdays:scheduleChanged?[]:(Array.isArray(a.completedWeekdays)?a.completedWeekdays:[])
      };

      if(completedImmediately){
        updated.recurrence='';
        updated.weekdays=[];
        updated.isCompleted=false;
        updated.lastCompletedPeriod='';
        updated.lastSkippedPeriod='';
        updated.skippedDates=[];
        updated.multiComplete=false;
        updated.requiredCompletions=1;
      }

      delete updated.trainStat;
      delete updated.trainReward;

      let list=kind==='Task'?state.tasks:state.missions;
      let i=list.findIndex(x=>x.id===updated.id);
      if(i<0)list.push(updated);else list[i]=updated;

      save();closeModal();render();
      if(completedImmediately)completeActivity('Task',updated.id);
    });

    const recurrenceSelect=$('select[name="recurrence"]',modalRoot);
    const weekdayBox=$('#weekday-options',modalRoot);
    const deadlineField=$('#deadline-field',modalRoot);
    const multiFields=$('#multi-complete-fields',modalRoot);
    const multiToggle=$('input[name="multiComplete"]',modalRoot);
    const planTaskHost=$('#mission-plan-task-list',modalRoot);

    let planTaskDrafts=(a.planTasks||[]).map(t=>({...t}));

    const readCurrentPlanTasks=()=>{
      if(!planTaskHost)return [];
      return collectPlanTaskEditor(planTaskHost,recurrenceSelect?.value==='Deadline');
    };

    const renderPlanTaskEditor=()=>{
      if(!planTaskHost)return;
      const parentHasDeadline=recurrenceSelect?.value==='Deadline';
      planTaskHost.innerHTML=planTaskDrafts.map((t,i)=>planTaskEditorMarkup(t,i,parentHasDeadline)).join('')
        ||'<p class="empty">No plan tasks added yet.</p>';

      planTaskHost.querySelectorAll('[data-remove-plan-task-row]').forEach(button=>{
        button.addEventListener('click',()=>{
          planTaskDrafts=readCurrentPlanTasks();
          planTaskDrafts.splice(Number(button.dataset.removePlanTaskRow),1);
          renderPlanTaskEditor();
        });
      });

      planTaskHost.querySelectorAll('.mission-plan-task').forEach(card=>{
        const type=card.querySelector('[name="planTaskRecurrence"]');
        const deadlineFields=card.querySelector('.plan-task-deadline-fields');
        const multi=card.querySelector('[name="planTaskMultiComplete"]');
        const count=card.querySelector('.plan-task-count-wrap input');

        const sync=()=>{
          if(deadlineFields)deadlineFields.hidden=type?.value!=='Deadline';
          if(count)count.disabled=!multi?.checked;
        };

        type?.addEventListener('change',sync);
        multi?.addEventListener('change',sync);
        sync();
      });
    };

    if(planTaskHost){
      $('#add-mission-plan-task',modalRoot).onclick=()=>{
        planTaskDrafts=readCurrentPlanTasks();
        planTaskDrafts.push({
          id:uid(),title:'',
          recurrence:recurrenceSelect?.value==='Deadline'?'Deadline':'One-time',
          dueDate:'',deadlineType:'UntilDate',
          multiComplete:false,requiredCompletions:2
        });
        renderPlanTaskEditor();
      };

      readPlanTaskEditor=readCurrentPlanTasks;
      renderPlanTaskEditor();
    }

    const updateFields=()=>{
      if(weekdayBox)weekdayBox.hidden=recurrenceSelect.value!=='Weekly-specific';
      if(deadlineField)deadlineField.hidden=recurrenceSelect.value!=='Deadline';
      if(multiFields)multiFields.hidden=recurrenceSelect.value==='Weekly-specific'||recurrenceSelect.value==='Completed';

      if(multiToggle&&multiFields){
        const count=$('input[name="requiredCompletions"]',multiFields);
        if(count)count.disabled=!multiToggle.checked;
      }
    };

    if(recurrenceSelect)recurrenceSelect.addEventListener('change',()=>{
      if(planTaskHost){
        planTaskDrafts=readCurrentPlanTasks();
        if(recurrenceSelect.value==='Deadline'){
          planTaskDrafts=planTaskDrafts.map(t=>({...t,recurrence:'Deadline'}));
        }
        renderPlanTaskEditor();
      }
      updateFields();
    });

    if(multiToggle)multiToggle.addEventListener('change',updateFields);
    updateFields();
  }

  function completeActivity(kind,id,weekdayIndex=null,stepIndex=null){
    let list=kind==='Task'?state.tasks:state.missions;
    let a=list.find(x=>x.id===id);
    if(!a||isDone(a))return;

    if(a.recurrence==='Deadline'&&!canCompleteDeadline(a)){
      alert(deadlineRestrictionText(a));
      return;
    }

    const recurring=a.recurrence==='Daily'||a.recurrence==='Weekly';
    const specific=kind==='Task'&&isSpecificWeekdayTask(a);
    const progress=taskProgress(a);
    const required=requiredCompletions(a);

    if(specific){
      if(progress.weekdays.length<required){
        const today=todayWeekday();
        if(weekdayIndex==null||weekdayIndex!==today||!a.weekdays.includes(today)||todayWasSkipped(a))return;
        if(!progress.weekdays.includes(weekdayIndex))progress.weekdays.push(weekdayIndex);
        a.completedWeekdays=progress.weekdays;
        if(progress.weekdays.length<required){save();render();return;}
      }
    }else if(required>1){
      if(progress.steps.length<required){
        if(stepIndex==null||stepIndex<0||stepIndex>=required)return;
        if(!progress.steps.includes(stepIndex))progress.steps.push(stepIndex);
        a.completionSteps=progress.steps;
        a.completionCount=progress.steps.length;
        if(progress.steps.length<required){save();render();return;}
      }
    }

    save();
    render();

    let rewardFields=kind==='Mission'
      ?`${field('Overall XP reward','xpReward',0,'number','min="0" max="1000" step="1"')}<p class="formhint">Choose how much overall XP this mission earns. Enter 0 for no overall XP.</p>`
      :`${select('Overall XP reward','awardXP',['Yes','No'],'Yes')}<p class="formhint">Choose whether to receive the usual 10 overall XP.</p>`;

    modal(`Complete ${kind}`,`
      <p class="formhint">All required completion buttons have been pressed. Rewards are awarded once for the completed activity.</p>
      ${rewardFields}
      ${kind==='Mission'?area('What happened? (optional)','whatHappened',''):''}
      ${trainRewardFields()}
      <p class="formhint">Your selected Train rewards will be added to each corresponding stat.</p>
    `,f=>{
      const xp=kind==='Mission'
        ?Math.max(0,Math.min(1000,Math.floor(Number(f.get('xpReward')||0))))
        :(f.get('awardXP')==='Yes'?10:0);

      const rewards=readTrainRewards(f);
      if(recurring)a.lastCompletedPeriod=activityPeriod(a);else a.isCompleted=true;
      a.lastSkippedPeriod='';

      if(kind==='Mission'){
        a.lastCompletionXP=xp;
        a.xpEarned=xp;
        a.whatHappened=String(f.get('whatHappened')||'').trim();
      }

      state.xp+=xp;
      applyTrainRewardsChange({},rewards);
      a.lastTrainRewards=rewards;

      save();closeModal();render();
    });
  }

  function cancelActivityThisTime(id){
    const a=byId(state.tasks,id);
    if(!a||!['Daily','Weekly'].includes(a.recurrence)||isDone(a))return;

    const specific=isSpecificWeekdayTask(a);
    if(specific){
      const progress=taskProgress(a);
      if(!a.weekdays.includes(todayWeekday())||progress.weekdays.includes(todayWeekday())||todayWasSkipped(a))return;
    }

    const message=specific
      ?`Cancel today's occurrence of "${a.title}"? It will remain scheduled for its other selected weekdays.`
      :`Cancel "${a.title}" for this ${a.recurrence.toLowerCase()} period? It will be available again in the next period.`;

    if(!confirm(message))return;

    if(specific){
      a.skippedDates=Array.isArray(a.skippedDates)?a.skippedDates:[];
      if(!a.skippedDates.includes(todayISO()))a.skippedDates.push(todayISO());
    }else{
      a.lastSkippedPeriod=activityPeriod(a);
    }

    save();render();
  }

  function deleteActivity(kind,id){
    if(!confirm(`Delete this ${kind.toLowerCase()}?`))return;

    let key=kind==='Task'?'tasks':'missions';
    state[key]=state[key].filter(x=>x.id!==id);

    save();
    render();
  }

  function planTaskCompletionControls(mission,task){
    const done=isDone(task);
    const progress=taskProgress(task);
    const required=requiredCompletions(task);
    const canComplete=canCompleteDeadline(task);
    let controls='';

    if(done){
      controls=`<span class="done small">✓ Completed · +${Number(task.xpEarned||0)} XP</span>`;
    }else if(required>1&&progress.steps.length>=required){
      controls=`<button class="btn tiny" data-complete-plan-task="${mission.id}" data-task-id="${task.id}" ${canComplete?'':'disabled'}>Finish and claim rewards</button>`;
    }else if(required>1){
      controls=Array.from({length:required},(_,step)=>`
        <button class="btn tiny ${progress.steps.includes(step)?'secondary':''}"
          data-complete-plan-step="${step}"
          data-mission-id="${mission.id}"
          data-task-id="${task.id}"
          ${progress.steps.includes(step)||!canComplete?'disabled':''}>
          ${progress.steps.includes(step)?'✓ ':''}Completion ${step+1}
        </button>
      `).join('');
      controls+=`<div class="completion-progress">${progress.steps.length} / ${required} completions.</div>`;
    }else{
      const content=[
      {label:'Plan',value:mission.plan||''},
      {label:'Description',value:mission.description||''},
      {label:'What happened?',value:mission.whatHappened||''}
    ].filter(x=>String(x.value||'').trim()).map(x=>`
      <article class="item"><b>${esc(x.label)}</b><p class="text-content">${esc(x.value)}</p></article>
    `).join('');

    modalRoot.innerHTML=`
      <div class="modal">
        <div class="modalbox" role="dialog" aria-modal="true" aria-label="${esc(mission.title)}">
          <div class="topline">
            <h2>${esc(mission.title)}</h2>
            <button type="button" class="btn secondary tiny" data-close-details>Close</button>
          </div>
          ${content||'<p class="empty">No mission notes have been added.</p>'}
          <div class="topline" style="margin-top:16px">
            <div><h3>Mission Plan Tasks</h3><p class="note">These tasks are tracked separately from the mission itself.</p></div>
            <button type="button" class="btn tiny" data-add-mission-plan-task="${mission.id}">+ Add plan task</button>
          </div>
          ${planTasks.length?planTasks.map(task=>{
            const done=isDone(task);
            const deadline=task.recurrence==='Deadline';
            return `
              <article class="mission-plan-task ${done?'completed':''}">
                <div class="plan-task-heading">
                  <b>${esc(task.title)}</b>
                  <span class="pill">${done?'Completed':deadline?'Deadline':'One-time'}</span>
                </div>
                <div class="deadline-rule">
                  ${deadline?`Due ${esc(dateLabel(task.dueDate))} · ${normalizeDeadlineType(task.deadlineType)==='OnDate'?'On the Date':'Until the Date'}`:'One-time plan task'}
                  ${deadline&&overdue(task)?' · OVERDUE':''}
                </div>
                ${planTaskCompletionControls(mission,task)}
                <div class="actions">
                  <button type="button" class="btn tiny secondary" data-edit-mission-plan-task="${mission.id}" data-task-id="${task.id}">Edit</button>
                  <button type="button" class="btn tiny danger" data-delete-mission-plan-task="${mission.id}" data-task-id="${task.id}">Delete</button>
                </div>
              </article>
            `;
          }).join(''):'<p class="empty">No plan tasks have been added to this mission.</p>'}
        </div>
      </div>
    `;

    $('[data-close-details]',modalRoot).onclick=closeModal;
  }

  function completePlanTask(missionId,taskId,stepIndex=null){
    const mission=byId(state.missions,missionId);
    const task=mission?byId(mission.planTasks,taskId):null;

    if(!mission||!task||isDone(task))return;

    if(task.recurrence==='Deadline'&&!canCompleteDeadline(task)){
      alert(deadlineRestrictionText(task));
      return;
    }

    const progress=taskProgress(task);
    const required=requiredCompletions(task);

    if(required>1&&progress.steps.length<required){
      if(stepIndex==null||stepIndex<0||stepIndex>=required)return;

      if(!progress.steps.includes(stepIndex))progress.steps.push(stepIndex);
      task.completionSteps=progress.steps;
      task.completionCount=progress.steps.length;

      save();
      missionDetailsDialog(mission);
      return;
    }

    if(required>1&&progress.steps.length<required)return;

    modal('Complete Mission Plan Task',`
      <p class="formhint">The required completion buttons have been pressed. Rewards are awarded once for this plan task.</p>
      ${select('Overall XP reward','awardXP',['Yes','No'],'Yes')}
      <p class="formhint">Choose whether to receive the usual 10 overall XP.</p>
      ${trainRewardFields()}
    `,f=>{
      const xp=f.get('awardXP')==='Yes'?10:0;
      const rewards=readTrainRewards(f);

      task.isCompleted=true;
      task.xpEarned=xp;
      task.lastTrainRewards=applyTrainRewardsChange({},rewards);
      state.xp+=xp;

      save();closeModal();render();
    });
  }

  function missionPlanTaskForm(mission,task=null){
    if(!mission)return;

    const parentHasDeadline=mission.recurrence==='Deadline';
    const t=task||{
      id:uid(),title:'',
      recurrence:parentHasDeadline?'Deadline':'One-time',
      dueDate:'',deadlineType:'UntilDate',
      multiComplete:false,requiredCompletions:2,
      isCompleted:false,completionSteps:[],completionCount:0,
      xpEarned:0,lastTrainRewards:{}
    };

    const recurrence=parentHasDeadline?'Deadline':(t.recurrence==='Deadline'?'Deadline':'One-time');

    modal(`${task?'Edit':'Add'} Mission Plan Task`,`
      ${field('Plan task name','title',t.title||'')}
      ${parentHasDeadline
        ?'<p class="formhint">This mission has a deadline, so its plan tasks must also have deadlines.</p>'
        :select('Plan task type','recurrence',[{value:'One-time',label:'One-time'},{value:'Deadline',label:'Deadline'}],recurrence)}
      <div id="plan-task-deadline-field" ${recurrence==='Deadline'?'':'hidden'}>
        ${field('Independent due date','dueDate',t.dueDate||'','date')}
        ${deadlineTypeField(t.deadlineType||'UntilDate')}
      </div>
      <div class="weekday-options">
        <label class="membercheck">
          <input type="checkbox" name="multiComplete" value="yes" ${t.multiComplete?'checked':''}>
          <span>Require multiple completions</span>
        </label>
        ${field('Number of completions','requiredCompletions',t.requiredCompletions||2,'number','min="2" max="30" step="1"')}
        <p class="formhint">Each required completion gets its own button in Mission Open Details.</p>
      </div>
    `,f=>{
      const title=String(f.get('title')||'').trim();
      if(!title)return;

      const selected=parentHasDeadline?'Deadline':(f.get('recurrence')==='Deadline'?'Deadline':'One-time');
      const dueDate=selected==='Deadline'?String(f.get('dueDate')||''):'';

      if(selected==='Deadline'&&!dueDate){
        alert('Choose an independent due date for this plan task.');
        return;
      }

      const deadlineType=normalizeDeadlineType(f.get('deadlineType'));
      const multiComplete=selected!=='Weekly-specific'&&f.get('multiComplete')==='yes';
      const requiredCompletions=multiComplete
        ?Math.max(2,Math.min(30,Math.floor(Number(f.get('requiredCompletions')||2))))
        :1;

      const changed=!task||
        task.recurrence!==selected||
        task.dueDate!==dueDate||
        (selected==='Deadline'&&normalizeDeadlineType(task.deadlineType)!==deadlineType)||
        !!task.multiComplete!==multiComplete||
        Number(task.requiredCompletions||1)!==requiredCompletions;

      const updated={
        ...(task||{}),
        id:task?.id||uid(),
        title,
        recurrence:selected,
        dueDate,
        deadlineType,
        multiComplete,
        requiredCompletions,
        isCompleted:changed?false:!!task.isCompleted,
        completionPeriod:changed?'':(task?.completionPeriod||''),
        completionCount:changed?0:Number(task?.completionCount||0),
        completionSteps:changed?[]:(Array.isArray(task?.completionSteps)?task.completionSteps:[]),
        completedWeekdays:changed?[]:(Array.isArray(task?.completedWeekdays)?task.completedWeekdays:[]),
        xpEarned:Math.max(0,Number(task?.xpEarned||0)),
        lastTrainRewards:cleanTrainRewards(task?.lastTrainRewards)
      };

      mission.planTasks=Array.isArray(mission.planTasks)?mission.planTasks:[];
      const index=mission.planTasks.findIndex(x=>x.id===updated.id);
      if(index<0)mission.planTasks.push(updated);
      else mission.planTasks[index]=updated;

      save();
      missionDetailsDialog(mission);
    });

    const recurrenceSelect=$('select[name="recurrence"]',modalRoot);
    const deadlineField=$('#plan-task-deadline-field',modalRoot);
    const multiToggle=$('input[name="multiComplete"]',modalRoot);
    const count=$('input[name="requiredCompletions"]',modalRoot);

    const update=()=>{
      if(deadlineField)deadlineField.hidden=(recurrenceSelect?.value||'Deadline')!=='Deadline';
      if(count)count.disabled=!multiToggle?.checked;
    };

    recurrenceSelect?.addEventListener('change',update);
    multiToggle?.addEventListener('change',update);
    update();
  }

  function deleteMissionPlanTask(mission,task){
    if(!mission||!task)return;
    if(!confirm(`Delete the plan task "${task.title}"?`))return;

    mission.planTasks=(mission.planTasks||[]).filter(t=>t.id!==task.id);
    save();
    missionDetailsDialog(mission);
  }

  function activityPage(kind){
    let list=kind==='Task'?state.tasks:state.missions;

    const taskType=a=>{
      if(isDone(a))return 'Completed';
      if(a.recurrence==='Deadline')return 'Deadline';
      if(isSpecificWeekdayTask(a))return 'Weekly (specific weekdays)';
      if(a.recurrence==='Daily')return 'Daily';
      if(a.recurrence==='Weekly')return 'Weekly';
      return 'One-time';
    };

    const sections=kind==='Task'
      ?['One-time','Daily','Weekly','Weekly (specific weekdays)','Deadline','Completed']
      :['One-time','Deadline','Completed'];

    const card=a=>{
      let done=isDone(a),late=overdue(a),specific=kind==='Task'&&isSpecificWeekdayTask(a);
      let progress=taskProgress(a),required=requiredCompletions(a);
      let weekdayLabel=specific?a.weekdays.slice().sort((x,y)=>x-y).map(n=>WEEKDAYS[n].slice(0,3)).join(', '):'';
      const canComplete=canCompleteDeadline(a);
      let controls='';

      if(done){
        controls=`<span class="done small">${a.lastSkippedPeriod===activityPeriod(a)?'↷ Cancelled for this period':'✓ Completed for this period'}</span>`;
      }else if(specific){
        controls=a.weekdays.slice().sort((x,y)=>x-y).map(day=>{
          let completed=progress.weekdays.includes(day),isToday=day===todayWeekday(),skipped=isToday&&todayWasSkipped(a);
          return `<button class="btn tiny ${completed?'secondary':''}" data-complete-weekday="${day}" data-id="${a.id}" ${completed||!isToday||skipped||!canComplete?'disabled':''}>${completed?'✓ ':''}${WEEKDAYS[day]}${skipped?' · Cancelled':''}</button>`;
        }).join('');
        controls+=`<div class="completion-progress">${progress.weekdays.length} / ${required} weekdays completed this week. Buttons are available only on their selected weekday.</div>`;
        if(progress.weekdays.length>=required)controls+=`<button class="btn tiny" data-complete-activity="Task" data-id="${a.id}" ${canComplete?'':'disabled'}>Finish and claim rewards</button>`;
        if(todayWasSkipped(a))controls+=`<div class="completion-progress">Today's occurrence was cancelled.</div>`;
      }else if(required>1){
        controls=progress.steps.length>=required
          ?`<button class="btn tiny" data-complete-activity="${kind}" data-id="${a.id}" ${canComplete?'':'disabled'}>Finish and claim rewards</button>`
          :Array.from({length:required},(_,step)=>`
            <button class="btn tiny ${progress.steps.includes(step)?'secondary':''}" data-complete-step="${step}" data-id="${a.id}" ${progress.steps.includes(step)||!canComplete?'disabled':''}>
              ${progress.steps.includes(step)?'✓ ':''}Completion ${step+1}
            </button>
          `).join('');
        controls+=`<div class="completion-progress">${progress.steps.length} / ${required} completions this ${a.recurrence==='Daily'?'day':a.recurrence==='Weekly'?'week':'task'}.</div>`;
      }else{
        controls=`<button class="btn tiny" data-complete-activity="${kind}" data-id="${a.id}" ${canComplete?'':'disabled'}>Complete ${kind}</button>`;
      }

      if(!done&&!canComplete){
        controls+=`<div class="completion-progress">${esc(deadlineRestrictionText(a))}</div>`;
      }

      const canCancelToday=!specific||(a.weekdays.includes(todayWeekday())&&!progress.weekdays.includes(todayWeekday())&&!todayWasSkipped(a));
      if(kind==='Task'&&!done&&['Daily','Weekly'].includes(a.recurrence)&&canCancelToday){
        controls+=`<button class="btn tiny secondary" data-cancel-activity="${a.id}">Cancel this time</button>`;
      }

      const planTaskCount=kind==='Mission'?(a.planTasks||[]).length:0;

      return `
        <article class="activity-card ${done?'completed':''} ${late?'is-overdue':''}">
          <div class="activity-main">
            <div class="activity-info">
              <h3 class="activity-title">${esc(a.title)}</h3>
              <div class="activity-meta">
                <span class="pill">${esc(specific?'Weekly (specific weekdays)':a.recurrence||'One-time')}</span>
                ${weekdayLabel?`<span class="pill">${esc(weekdayLabel)}</span>`:''}
                ${a.priority?`<span class="pill">${esc(a.priority)} priority</span>`:''}
                ${a.dueDate?`<span class="pill ${late?'overdue-text':''}">Due ${esc(dateLabel(a.dueDate))}</span>`:''}
                ${a.recurrence==='Deadline'?`<span class="pill">${normalizeDeadlineType(a.deadlineType)==='OnDate'?'On the Date':'Until the Date'}</span>`:''}
                ${late?'<span class="pill overdue-text">OVERDUE</span>':''}
                ${planTaskCount?`<span class="pill">${planTaskCount} plan task${planTaskCount===1?'':'s'}</span>`:''}
              </div>
              <div class="sub small">${kind==='Mission'&&a.lastCompletionXP!=null?`Last completion: ${a.lastCompletionXP} XP`:'Train reward is chosen when completed'}</div>
            </div>
            <div class="activity-actions">
              ${kind==='Task'&&String(a.description||'').trim()?`<button class="btn tiny secondary" data-open-task-details="yes" data-id="${a.id}">Open Details</button>`:''}
              ${kind==='Mission'&&(String(a.plan||'').trim()||String(a.description||'').trim()||String(a.whatHappened||'').trim()||planTaskCount)?`<button class="btn tiny secondary" data-open-mission-details="yes" data-id="${a.id}">Open Details</button>`:''}
              <button class="btn tiny secondary" data-edit-activity="${kind}" data-id="${a.id}">Edit</button>
              <button class="btn tiny danger" data-delete-activity="${kind}" data-id="${a.id}">Delete</button>
            </div>
          </div>
          <div class="activity-controls">${controls}</div>
        </article>`;
    };

    return `
      <div class="topline"><h2>Your ${kind==='Task'?'Tasks':'Missions'}</h2><button class="btn" data-add-activity="${kind}">+ Add ${kind}</button></div>
      ${sections.map(section=>{
        const items=list.filter(a=>taskType(a)===section);
        if(!items.length)return '';
        return `<details class="activity-section" ${section==='One-time'||section==='Daily'||section==='Deadline'?'open':''}>
          <summary>${section}<span class="sub small">${items.length}</span></summary>
          <div class="activity-section-content"><div class="activity-list">${items.map(card).join('')}</div></div>
        </details>`;
      }).join('')}
      ${list.length?'':'<p class="empty">Nothing here yet. Add your first '+kind.toLowerCase()+'.</p>'}
    `;
  }
    function homePage(){
    let t=state.tasks.filter(a=>!isDone(a)).length;
    let m=state.missions.filter(a=>!isDone(a)).length;
    let c=state.confidants.length;
    let g=state.groups.length;
    let level=Math.floor(state.xp/100)+1;

    let active=state.missions.filter(a=>a.dueDate&&!isDone(a)).sort((a,b)=>a.dueDate.localeCompare(b.dueDate));

    return `
      <div class="grid">
        <div class="metric"><span>PLAYER LEVEL</span><b>${level}</b><small class="sub">${state.xp%100}/100 XP</small></div>
        <div class="metric"><span>TOTAL XP</span><b>${state.xp}</b><small class="sub">Experience</small></div>
        <div class="metric"><span>TASKS</span><b>${t}</b><small class="sub">Incomplete</small></div>
        <div class="metric"><span>MISSIONS</span><b>${m}</b><small class="sub">Incomplete</small></div>
        <div class="metric"><span>CONFIDANTS</span><b>${c}</b><small class="sub">Relationships</small></div>
        <div class="metric"><span>GROUPS</span><b>${g}</b><small class="sub">Group relationships</small></div>
      </div>

      <div class="panel">
        <h2>EXPERIENCE</h2>
        <div class="bar"><i style="width:${state.xp%100}%"></i></div>
        <div class="sub small">${state.xp%100} / 100 XP to next player level</div>
        <div class="actions"><button class="btn tiny secondary" data-downgrade-xp>Downgrade XP</button></div>
      </div>

      <div class="panel">
        <h2>MISSION DEADLINES</h2>
        <p class="note">Countdown for your active missions with deadlines.</p>
        ${active.length?active.map(a=>{
          let days=daysBetween(todayISO(),a.dueDate);
          let late=days<0;
          return `<article class="item">
            <div class="topline"><b>${esc(a.title)}</b><span class="${late?'overdue-text':'sub'}">${late?'OVERDUE':days===0?'DUE TODAY':`${days} day${days===1?'':'s'} left`}</span></div>
            <div class="sub small">${esc(dateLabel(a.dueDate))} · ${normalizeDeadlineType(a.deadlineType)==='OnDate'?'On the Date':'Until the Date'}</div>
            <div class="actions"><button class="btn tiny secondary" data-open-mission="${a.id}">View mission</button></div>
          </article>`;
        }).join(''):'<p class="empty">No active missions with deadlines.</p>'}
      </div>

      <div class="panel">
        <h2>YOUR JOURNEY</h2>
        <p class="note">Build your stats through Train rewards, strengthen individual Confidant relationships, and develop group relationships through shared hangouts.</p>
      </div>
    `;
  }

  function statsPage(){
    return `
      <h2>Social Stats</h2>
      ${STATS.map(s=>{
        let p=statInfo(s);
        let raw=state.stats[s]||{level:1,train:0};
        return `<div class="panel">
          <div class="statline"><b>${s}</b><b>LEVEL ${p.level}</b></div>
          ${p.required?`
            <div class="bar"><i style="width:${Math.min(100,p.earned/p.required*100)}%"></i></div>
            <div class="statline small sub"><span>${p.earned} / ${p.required} Train to next level</span><span>${raw.train||0} total Train</span></div>
          `:'<span class="done small">MAXIMUM LEVEL</span>'}
          <div class="actions"><button class="btn tiny secondary" data-downgrade-stat="${s}" ${Number(raw.train||0)>0?'':'disabled'}>Downgrade Train</button></div>
        </div>`;
      }).join('')}
    `;
  }

  function confPage(){
    return `
      <div class="topline"><h2>Your Confidants</h2><button class="btn" data-add-confidant>+ Add Confidant</button></div>
      ${state.confidants.length?state.confidants.map(c=>{
        let p=rankInfo(c.progressPoints);
        return `<div class="panel">
          <div class="topline"><div class="grow"><h3>${esc(c.name)}</h3><div class="sub small">${esc(c.description||'')}</div></div><b>RANK ${p.rank}</b></div>
          <div class="bar"><i style="width:${p.required?p.earned/p.required*100:100}%"></i></div>
          <div class="sub small">${p.required?`${p.earned}/${p.required} points`:'MAX RANK'} · ${c.hangouts.filter(h=>h.completedAt).length+(c.legacyHangoutsCompleted||0)} completed hangouts</div>
          <div class="actions">
            <button class="btn tiny" data-open-conf="${c.id}">Open profile</button>
            <button class="btn tiny secondary" data-edit-conf="${c.id}">Edit</button>
            <button class="btn tiny secondary" data-downgrade-conf="${c.id}" ${c.progressPoints>0?'':'disabled'}>Downgrade</button>
            <button class="btn tiny danger" data-delete-conf="${c.id}">Delete</button>
          </div>
        </div>`;
      }).join(''):'<p class="empty">You have not added any Confidants yet.</p>'}
      <div class="panel">
        <h3>Group Confidants</h3>
        <div class="actions"><button class="btn" data-add-group ${state.confidants.length?'':'disabled'}>+ Create group</button></div>
        ${state.groups.length?state.groups.map(g=>{
          let p=rankInfo(g.progressPoints);
          return `<article class="item">
            <div class="topline"><b>${esc(g.name)}</b><b>RANK ${p.rank}</b></div>
            <div class="bar"><i style="width:${p.required?p.earned/p.required*100:100}%"></i></div>
            <div class="sub small">${g.members.length} members · ${p.required?`${p.earned}/${p.required} points`:'MAX RANK'}</div>
            <div class="actions">
              <button class="btn tiny" data-open-group="${g.id}">Open group</button>
              <button class="btn tiny secondary" data-edit-group="${g.id}">Edit</button>
              <button class="btn tiny secondary" data-downgrade-group="${g.id}" ${g.progressPoints>0?'':'disabled'}>Downgrade</button>
              <button class="btn tiny danger" data-delete-group="${g.id}">Delete</button>
            </div>
          </article>`;
        }).join(''):'<p class="empty">No groups created yet.</p>'}
      </div>
    `;
  }

  function rankCard(label,points){
    let p=rankInfo(points);
    return `<div class="panel">
      <div class="statline"><b>${label}</b><b>RANK ${p.rank}/10</b></div>
      ${p.required?`
        <div class="bar"><i style="width:${p.earned/p.required*100}%"></i></div>
        <div class="sub small">${p.earned} / ${p.required} points · ${p.required-p.earned} more to Rank ${p.rank+1}</div>
      `:'<span class="done small">MAX RANK</span>'}
    </div>`;
  }

  function personalTaskForm(c,item=null){
    const task=item||{title:'',recurrence:'One-time',dueDate:'',isCompleted:false};
    const recurrence=task.recurrence==='Deadline'?'Deadline':'One-time';

    modal(`${item?'Edit':'New'} Confidant Task`,`
      ${field('Task name','title',task.title||'')}
      ${select('Frequency','recurrence',[{value:'One-time',label:'One-time'},{value:'Deadline',label:'Deadline'}],recurrence)}
      <div id="personal-deadline-field">${field('Deadline date','dueDate',task.dueDate||'','date')}</div>
      <p class="formhint">Confidant task deadlines retain their existing completion behavior. The date affects Calendar placement and overdue indication.</p>
    `,f=>{
      const title=String(f.get('title')||'').trim();
      if(!title)return;

      const selected=f.get('recurrence');
      const dueDate=selected==='Deadline'?String(f.get('dueDate')||''):'';

      if(selected==='Deadline'&&!dueDate){
        alert('Choose a deadline date.');
        return;
      }

      const updated={...task,id:task.id||uid(),title,recurrence:selected,dueDate};
      const index=c.tasks.findIndex(x=>x.id===updated.id);

      if(index<0)c.tasks.push(updated);
      else c.tasks[index]=updated;

      save();closeModal();render();
    });

    const recurrenceSelect=$('select[name="recurrence"]',modalRoot);
    const deadlineField=$('#personal-deadline-field',modalRoot);
    const updateDeadline=()=>{if(deadlineField)deadlineField.hidden=recurrenceSelect.value!=='Deadline';};

    if(recurrenceSelect)recurrenceSelect.addEventListener('change',updateDeadline);
    updateDeadline();
  }

  function completePersonalTask(c,t){
    if(!c||!t||t.isCompleted)return;

    modal('Complete Confidant Task',`
      ${field('Confidant points reward','pointsEarned',0,'number','min="0" max="1000" step="1"')}
      <p class="formhint">The default reward is 0 points. Completing a personal task also awards 10 overall XP.</p>
    `,f=>{
      const points=Math.max(0,Math.min(1000,Math.floor(Number(f.get('pointsEarned')||0))));
      t.isCompleted=true;
      t.pointsEarned=points;
      t.xpEarned=10;
      c.progressPoints=Math.max(0,Number(c.progressPoints||0))+points;
      state.xp=Math.max(0,Number(state.xp||0))+10;

      save();closeModal();render();
    });
  }

  function detailsDialog(title,sections){
    const content=sections.filter(x=>String(x.value||'').trim()).map(x=>`
      <article class="item"><b>${esc(x.label)}</b><p class="text-content">${esc(x.value)}</p></article>
    `).join('');

    modalRoot.innerHTML=`
      <div class="modal"><div class="modalbox" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="topline"><h2>${esc(title)}</h2><button type="button" class="btn secondary tiny" data-close-details>Close</button></div>
        ${content||'<p class="empty">No details have been added.</p>'}
      </div></div>`;

    $('[data-close-details]',modalRoot).onclick=closeModal;
  }

  function hangoutDateField(date){
    return `${field('Scheduled date','dueDate',date||todayISO(),'date','required')}`;
  }

  function hangoutDateStatus(h){
    if(!h.dueDate)return 'No scheduled date (legacy hangout)';
    if(h.dueDate===todayISO())return 'Scheduled for today';
    return `Scheduled for ${dateLabel(h.dueDate)}`;
  }

  function canCompleteHangout(h){
    // Legacy hangouts created before date scheduling remain completable.
    return !h.dueDate||h.dueDate===todayISO();
  }

  function confProfile(c){
    let p=rankInfo(c.progressPoints);
    let planned=c.hangouts.filter(h=>!h.completedAt);
    let completed=c.hangouts.filter(h=>h.completedAt).slice().reverse();

    return `
      <div class="topline">
        <button class="btn secondary tiny" data-back-conf>← Confidants</button>
        <button class="btn tiny secondary" data-edit-conf="${c.id}">Edit profile</button>
      </div>
      <div class="panel">
        <h2>${esc(c.name)}</h2>
        <b class="sub">${esc(c.description||'')}</b>
        <p class="text-content">${esc(c.paragraph||'No story has been written yet.')}</p>
      </div>
      ${rankCard('CONFIDANT RANK',c.progressPoints)}
      <div class="actions"><button class="btn tiny secondary" data-downgrade-conf="${c.id}" ${c.progressPoints>0?'':'disabled'}>Downgrade Confidant</button></div>
      <div class="panel">
        <div class="topline"><h3>HANGOUTS</h3><button class="btn tiny" data-add-hangout="${c.id}">+ Plan hangout</button></div>
        <p class="note">A hangout can only be completed on its scheduled date. You can edit its date before or after completion.</p>
        ${planned.map(h=>`
          <article class="item">
            <b class="text-content">${esc(h.plan)}</b>
            <div class="sub small">${esc(hangoutDateStatus(h))}</div>
            <div class="actions">
              <button class="btn tiny" data-complete-hangout="${c.id}" data-id="${h.id}" ${canCompleteHangout(h)?'':'disabled'}>Complete hangout</button>
              <button class="btn tiny secondary" data-edit-hangout="${c.id}" data-id="${h.id}">Edit plan/date</button>
              <button class="btn tiny danger" data-delete-hangout="${c.id}" data-id="${h.id}">Delete</button>
            </div>
            ${h.dueDate&&!canCompleteHangout(h)?'<div class="completion-progress">Completion is available on the scheduled date only.</div>':''}
          </article>
        `).join('')||'<p class="empty">No planned hangouts.</p>'}
        <h3 style="margin-top:18px">Completed hangouts (${completed.length+(c.legacyHangoutsCompleted||0)})</h3>
        ${completed.map(h=>`
          <article class="item">
            <div class="sub small">Scheduled: ${esc(h.dueDate?dateLabel(h.dueDate):'No date')} · Completed: ${esc(new Date(h.completedAt).toLocaleString())}</div>
            <b>PLAN</b><p class="text-content">${esc(h.plan)}</p>
            <b>WHAT HAPPENED</b><p class="text-content">${esc(h.whatHappened||'No notes added.')}</p>
            <span class="pill">POINTS EARNED: ${h.pointsEarned||0}</span>
            <span class="pill">XP EARNED: ${h.xpEarned||0}</span>
            ${trainSummary(h.trainRewards)?`<div class="pill">TRAIN: ${esc(trainSummary(h.trainRewards))}</div>`:''}
            <div class="actions">
              <button class="btn tiny secondary" data-edit-hangout="${c.id}" data-id="${h.id}">Edit record/date</button>
              <button class="btn tiny danger" data-delete-hangout="${c.id}" data-id="${h.id}">Delete</button>
            </div>
          </article>
        `).join('')||'<p class="empty">No completed hangouts yet.</p>'}
      </div>
      <div class="panel">
        <div class="topline"><h3>PERSONAL TASKS</h3><button class="btn tiny" data-add-personal-task="${c.id}">+ Add</button></div>
        ${c.tasks.length?c.tasks.map(t=>`
          <article class="item ${overdue(t)?'is-overdue':''}">
            <div class="row">
              <input type="checkbox" data-toggle-personal="${c.id}" data-id="${t.id}" ${t.isCompleted?'checked':''}>
              <div class="grow">
                <span class="${t.isCompleted?'done':''} text-content">${esc(t.title)}</span>
                ${t.recurrence==='Deadline'&&t.dueDate?`<div class="small ${overdue(t)?'overdue-text':'sub'}">Due ${esc(dateLabel(t.dueDate))}${overdue(t)?' · OVERDUE':''}</div>`:''}
                ${t.isCompleted?`<div class="small done">Completed · +${Number(t.pointsEarned??1)} Confidant points · +${Number(t.xpEarned??10)} XP</div>`:''}
              </div>
              <button class="btn tiny secondary" data-edit-personal="${c.id}" data-id="${t.id}">Edit</button>
              <button class="btn tiny danger" data-delete-personal="${c.id}" data-id="${t.id}">×</button>
            </div>
          </article>
        `).join(''):'<p class="empty">No personal tasks yet.</p>'}
      </div>
    `;
  }

  function groupProfile(g){
    let p=rankInfo(g.progressPoints);
    let planned=g.hangouts.filter(h=>!h.completedAt);
    let completed=g.hangouts.filter(h=>h.completedAt).slice().reverse();

    return `
      <div class="topline">
        <button class="btn secondary tiny" data-back-group>← Confidants</button>
        <button class="btn tiny secondary" data-edit-group="${g.id}">Edit group</button>
      </div>
      ${rankCard(`${esc(g.name)} · GROUP RANK`,g.progressPoints)}
      <div class="actions"><button class="btn tiny secondary" data-downgrade-group="${g.id}" ${g.progressPoints>0?'':'disabled'}>Downgrade Group Rank</button></div>
      <div class="panel">
        <h3>GROUP MEMBERS (${g.members.length})</h3>
        ${g.members.map(m=>{
          let c=state.confidants.find(x=>x.id===m.confidantID);
          let r=c?rankInfo(c.progressPoints):{rank:'?'};
          return `<article class="item"><b>${esc(c?.name||'Unknown Confidant')} · Rank ${r.rank}</b><p class="note">${esc(m.story||'No group story has been added.')}</p></article>`;
        }).join('')}
      </div>
      <div class="panel">
        <div class="topline"><h3>GROUP HANGOUTS</h3><button class="btn tiny" data-add-group-hangout="${g.id}">+ Plan group hangout</button></div>
        <p class="note">A group hangout can only be completed on its scheduled date. Rewards can include group points, points for each member, overall XP, and multiple Train rewards.</p>
        ${planned.map(h=>`
          <article class="item">
            <b class="text-content">${esc(h.plan)}</b>
            <div class="sub small">${esc(hangoutDateStatus(h))}</div>
            <div class="actions">
              <button class="btn tiny" data-complete-group-hangout="${g.id}" data-id="${h.id}" ${canCompleteHangout(h)?'':'disabled'}>Complete group hangout</button>
              <button class="btn tiny secondary" data-edit-group-hangout="${g.id}" data-id="${h.id}">Edit plan/date</button>
              <button class="btn tiny danger" data-delete-group-hangout="${g.id}" data-id="${h.id}">Delete</button>
            </div>
            ${h.dueDate&&!canCompleteHangout(h)?'<div class="completion-progress">Completion is available on the scheduled date only.</div>':''}
          </article>
        `).join('')||'<p class="empty">No planned group hangouts.</p>'}
        <h3 style="margin-top:18px">Completed group hangouts (${completed.length})</h3>
        ${completed.map(h=>`
          <article class="item">
            <div class="sub small">Scheduled: ${esc(h.dueDate?dateLabel(h.dueDate):'No date')} · Completed: ${esc(new Date(h.completedAt).toLocaleString())}</div>
            <b>PLAN</b><p class="text-content">${esc(h.plan)}</p>
            <b>WHAT HAPPENED</b><p class="text-content">${esc(h.whatHappened||'No notes added.')}</p>
            <span class="pill">GROUP POINTS: ${h.groupPointsEarned||0}</span>
            <span class="pill">POINTS FOR EACH MEMBER: ${h.individualPointsEarned||0}</span>
            <span class="pill">XP EARNED: ${h.xpEarned||0}</span>
            ${trainSummary(h.trainRewards)?`<div class="pill">TRAIN: ${esc(trainSummary(h.trainRewards))}</div>`:''}
            <div class="actions">
              <button class="btn tiny secondary" data-edit-group-hangout="${g.id}" data-id="${h.id}">Edit record/date</button>
              <button class="btn tiny danger" data-delete-group-hangout="${g.id}" data-id="${h.id}">Delete</button>
            </div>
          </article>
        `).join('')||'<p class="empty">No completed group hangouts yet.</p>'}
      </div>
    `;
  }

  function confidantForm(c){
    modal(`${c?'Edit':'New'} Confidant`,`
      ${field("Confidant's name",'name',c?.name||'')}
      ${field('Short description','description',c?.description||'')}
      ${area('Their story','paragraph',c?.paragraph||'')}
    `,f=>{
      let name=f.get('name').trim();
      if(!name)return;

      if(c){
        Object.assign(c,{
          name,
          description:f.get('description').trim(),
          paragraph:f.get('paragraph').trim()
        });
      }else{
        state.confidants.push({
          id:uid(),name,
          description:f.get('description').trim(),
          paragraph:f.get('paragraph').trim(),
          tasks:[],progressPoints:0,hangouts:[],legacyHangoutsCompleted:0
        });
      }

      save();closeModal();render();
    });
  }

  function groupForm(g){
    let selected=new Set((g?.members||[]).map(m=>m.confidantID));

    let body=`
      ${field('Group name','name',g?.name||'')}
      <label>Members and their group stories</label>
      ${state.confidants.map(c=>{
        let m=(g?.members||[]).find(x=>x.confidantID===c.id);
        return `
          <div class="panel" style="padding:10px">
            <div class="membercheck">
              <input type="checkbox" name="member" value="${c.id}" ${selected.has(c.id)?'checked':''}>
              <label>${esc(c.name)}</label>
            </div>
            <label class="small">Story for this member (optional)</label>
            <textarea name="story_${c.id}" style="min-height:55px">${esc(m?.story||'')}</textarea>
          </div>`;
      }).join('')}
    `;

    modal(`${g?'Edit':'Create'} Confidant Group`,body,f=>{
      let name=f.get('name').trim();
      let ids=f.getAll('member');
      if(!name||!ids.length)return;

      let members=ids.map(id=>({confidantID:id,story:String(f.get('story_'+id)||'').trim()}));
      if(g)Object.assign(g,{name,members});
      else state.groups.push({id:uid(),name,members,progressPoints:0,hangouts:[]});

      save();closeModal();render();
    });
  }

  function downgradeForm(title,label,current,onApply){
    const available=Math.max(0,Math.floor(Number(current)||0));
    if(!available){
      alert('There are no points available to remove.');
      return;
    }

    modal(title,`
      <p class="note">Current ${esc(label)}: <b>${available}</b>. This change is manual and will not alter completed activity records.</p>
      ${field(`${label} to remove`,'amount',1,'number',`min="1" max="${available}" step="1" required`)}
      <label style="display:flex;align-items:center;gap:9px">
        <input type="checkbox" name="removeXP" value="yes"> Also remove XP
      </label>
      ${field('XP amount to remove','xpAmount',0,'number',`min="0" max="${state.xp}" step="1"`)}
      <p class="formhint">Current overall XP: ${state.xp}.</p>
    `,f=>{
      let amount=Math.max(0,Math.min(available,Math.floor(Number(f.get('amount')||0))));
      if(amount<=0){
        alert('Enter an amount greater than zero.');
        return;
      }

      let xp=f.get('removeXP')==='yes'
        ?Math.max(0,Math.min(state.xp,Math.floor(Number(f.get('xpAmount')||0))))
        :0;

      onApply(amount);
      state.xp=Math.max(0,state.xp-xp);

      save();closeModal();render();
    });
  }

  function downgradeXPForm(){
    let available=Math.max(0,Math.floor(Number(state.xp)||0));
    if(!available){
      alert('There is no XP available to remove.');
      return;
    }

    modal('Downgrade Overall XP',`
      <p class="note">Current overall XP: <b>${available}</b>.</p>
      ${field('XP to remove','amount',1,'number',`min="1" max="${available}" step="1" required`)}
      <p class="formhint">Removing XP can also lower your Player Level.</p>
    `,f=>{
      let amount=Math.max(0,Math.min(available,Math.floor(Number(f.get('amount')||0))));
      if(amount<=0){
        alert('Enter an amount greater than zero.');
        return;
      }

      state.xp=Math.max(0,state.xp-amount);
      save();closeModal();render();
    });
  }

  function simplePlanForm(title,old,saveFn){
    modal(title,`
      ${area('Plan','plan',old?.plan||'')}
      ${hangoutDateField(old?.dueDate||'')}
    `,f=>{
      let plan=f.get('plan').trim();
      let dueDate=String(f.get('dueDate')||'');
      if(!plan)return;
      if(!dueDate){
        alert('Choose a scheduled date for this hangout.');
        return;
      }

      saveFn(plan,dueDate);
      closeModal();render();
    });
  }

  function completeHangoutForm(c,h){
    if(!c||!h||h.completedAt||!canCompleteHangout(h)){
      alert('This hangout can only be completed on its scheduled date.');
      return;
    }

    modal('Complete Hangout',`
      <div class="panel">
        <b>PLAN</b>
        <p class="text-content">${esc(h.plan)}</p>
        <div class="note">Scheduled: ${esc(h.dueDate?dateLabel(h.dueDate):'No date')}</div>
      </div>
      ${area('What happened','what',h.whatHappened||'')}
      ${field('Confidant points earned','points',h.pointsEarned||0,'number','min="0" max="500" step="1"')}
      ${field('Overall XP reward','xpEarned',h.xpEarned||0,'number','min="0" max="1000" step="1"')}
      ${trainRewardFields(h.trainRewards)}
      <p class="formhint">Enter 0 for any reward you do not want to award.</p>
    `,f=>{
      let points=Math.max(0,Math.min(500,Math.floor(Number(f.get('points')||0))));
      let xp=Math.max(0,Math.min(1000,Math.floor(Number(f.get('xpEarned')||0))));
      let rewards=readTrainRewards(f);

      c.progressPoints+=points;
      state.xp+=xp;
      const applied=applyTrainRewardsChange({},rewards);

      Object.assign(h,{
        whatHappened:f.get('what').trim(),
        pointsEarned:points,
        xpEarned:xp,
        trainRewards:applied,
        completedAt:new Date().toISOString()
      });

      save();closeModal();render();
    });
  }

  function completeGroupHangoutForm(g,h){
    if(!g||!h||h.completedAt||!canCompleteHangout(h)){
      alert('This group hangout can only be completed on its scheduled date.');
      return;
    }

    let names=g.members.map(m=>state.confidants.find(c=>c.id===m.confidantID)?.name||'Unknown').join(', ');

    modal('Complete Group Hangout',`
      <div class="panel">
        <b>PLAN</b><p class="text-content">${esc(h.plan)}</p>
        <div class="note">Members: ${esc(names)}</div>
        <div class="note">Scheduled: ${esc(h.dueDate?dateLabel(h.dueDate):'No date')}</div>
      </div>
      ${area('What happened','what',h.whatHappened||'')}
      <div class="fieldrow">
        ${field('Points for the group','groupPoints',h.groupPointsEarned||0,'number','min="0" max="500" step="1"')}
        ${field('Points for each member','individualPoints',h.individualPointsEarned||0,'number','min="0" max="500" step="1"')}
      </div>
      ${field('Overall XP reward','xpEarned',h.xpEarned||0,'number','min="0" max="1000" step="1"')}
      ${trainRewardFields(h.trainRewards)}
      <p class="note">Group points advance the group's independent rank. Individual points are awarded to every current group member.</p>
    `,f=>{
      let gp=Math.max(0,Math.min(500,Math.floor(Number(f.get('groupPoints')||0))));
      let ip=Math.max(0,Math.min(500,Math.floor(Number(f.get('individualPoints')||0))));
      let xp=Math.max(0,Math.min(1000,Math.floor(Number(f.get('xpEarned')||0))));
      let rewards=readTrainRewards(f);

      g.progressPoints+=gp;
      g.members.forEach(m=>{
        let c=state.confidants.find(x=>x.id===m.confidantID);
        if(c)c.progressPoints+=ip;
      });
      state.xp+=xp;

      const applied=applyTrainRewardsChange({},rewards);
      Object.assign(h,{
        whatHappened:f.get('what').trim(),
        groupPointsEarned:gp,
        individualPointsEarned:ip,
        xpEarned:xp,
        trainRewards:applied,
        completedAt:new Date().toISOString()
      });

      save();closeModal();render();
    });
  }

  function editHangoutForm(c,h){
    if(!c||!h)return;

    modal(h.completedAt?'Edit Completed Hangout':'Edit Hangout Plan',`
      ${field('Plan','plan',h.plan)}
      ${hangoutDateField(h.dueDate||'')}
      ${h.completedAt?`
        ${area('What happened','what',h.whatHappened||'')}
        ${field('Points earned','points',h.pointsEarned||0,'number','min="0" max="500" step="1"')}
        ${field('Overall XP reward','xpEarned',h.xpEarned||0,'number','min="0" max="1000" step="1"')}
        ${trainRewardFields(h.trainRewards)}
      `:''}
    `,f=>{
      let plan=f.get('plan').trim();
      let dueDate=String(f.get('dueDate')||'');
      if(!plan)return;
      if(!dueDate){
        alert('Choose a scheduled date for this hangout.');
        return;
      }

      if(h.completedAt){
        let pts=Math.max(0,Math.min(500,Math.floor(Number(f.get('points')||0))));
        let xp=Math.max(0,Math.min(1000,Math.floor(Number(f.get('xpEarned')||0))));
        let rewards=readTrainRewards(f);

        c.progressPoints=Math.max(0,c.progressPoints-(h.pointsEarned||0)+pts);
        state.xp=Math.max(0,state.xp-(h.xpEarned||0)+xp);
        const applied=applyTrainRewardsChange(h.trainRewards,rewards);

        Object.assign(h,{
          plan,dueDate,
          whatHappened:f.get('what').trim(),
          pointsEarned:pts,xpEarned:xp,trainRewards:applied
        });
      }else{
        Object.assign(h,{plan,dueDate});
      }

      save();closeModal();render();
    });
  }

  function editGroupHangoutForm(g,h){
    if(!g||!h)return;

    modal(h.completedAt?'Edit Completed Group Hangout':'Edit Group Hangout Plan',`
      ${field('Plan','plan',h.plan)}
      ${hangoutDateField(h.dueDate||'')}
      ${h.completedAt?`
        ${area('What happened','what',h.whatHappened||'')}
        <div class="fieldrow">
          ${field('Group points','gp',h.groupPointsEarned||0,'number','min="0" max="500" step="1"')}
          ${field('Points for each member','ip',h.individualPointsEarned||0,'number','min="0" max="500" step="1"')}
        </div>
        ${field('Overall XP reward','xpEarned',h.xpEarned||0,'number','min="0" max="1000" step="1"')}
        ${trainRewardFields(h.trainRewards)}
      `:''}
    `,f=>{
      let plan=f.get('plan').trim();
      let dueDate=String(f.get('dueDate')||'');
      if(!plan)return;
      if(!dueDate){
        alert('Choose a scheduled date for this hangout.');
        return;
      }

      if(h.completedAt){
        let gp=Math.max(0,Math.min(500,Math.floor(Number(f.get('gp')||0))));
        let ip=Math.max(0,Math.min(500,Math.floor(Number(f.get('ip')||0))));
        let xp=Math.max(0,Math.min(1000,Math.floor(Number(f.get('xpEarned')||0))));
        let rewards=readTrainRewards(f);

        g.progressPoints=Math.max(0,g.progressPoints-(h.groupPointsEarned||0)+gp);
        g.members.forEach(m=>{
          let c=byId(state.confidants,m.confidantID);
          if(c)c.progressPoints=Math.max(0,c.progressPoints-(h.individualPointsEarned||0)+ip);
        });
        state.xp=Math.max(0,state.xp-(h.xpEarned||0)+xp);

        const applied=applyTrainRewardsChange(h.trainRewards,rewards);
        Object.assign(h,{
          plan,dueDate,
          whatHappened:f.get('what').trim(),
          groupPointsEarned:gp,
          individualPointsEarned:ip,
          xpEarned:xp,
          trainRewards:applied
        });
      }else{
        Object.assign(h,{plan,dueDate});
      }

      save();closeModal();render();
    });
  }
    /* CALENDAR */
  function calendarEvents(date,includeFlexible=false){
    const events=[];

    state.tasks.forEach(a=>{
      if(a.dueDate===date){
        events.push({kind:'Task',item:a,weeklyOccurrence:false});
      }
    });

    state.tasks.forEach(a=>{
      if(!isSpecificWeekdayTask(a))return;
      const weekday=new Date(dateUTC(date)).getUTCDay();
      if(a.weekdays.includes(weekday)&&!events.some(e=>e.kind==='Task'&&e.item.id===a.id)){
        events.push({kind:'Task',item:a,weeklyOccurrence:true});
      }
    });

    state.missions.forEach(a=>{
      if(a.dueDate===date){
        events.push({kind:'Mission',item:a,weeklyOccurrence:false});
      }

      (a.planTasks||[]).forEach(t=>{
        if(t.recurrence==='Deadline'&&t.dueDate===date){
          events.push({
            kind:'Mission Plan Task',
            item:t,
            mission:a,
            weeklyOccurrence:false
          });
        }
      });
    });

    state.confidants.forEach(c=>{
      (c.tasks||[]).forEach(t=>{
        if(t.recurrence==='Deadline'&&t.dueDate===date){
          events.push({kind:'Confidant Task',item:t,confidant:c,weeklyOccurrence:false});
        }
      });

      (c.hangouts||[]).forEach(h=>{
        if(h.dueDate===date){
          events.push({kind:'Hangout',item:h,confidant:c,weeklyOccurrence:false});
        }
      });
    });

    state.groups.forEach(g=>{
      (g.hangouts||[]).forEach(h=>{
        if(h.dueDate===date){
          events.push({kind:'Group Hangout',item:h,group:g,weeklyOccurrence:false});
        }
      });
    });

    if(includeFlexible){
      state.tasks.forEach(a=>{
        if(!a.dueDate&&['Daily','Weekly'].includes(a.recurrence)&&!isSpecificWeekdayTask(a)){
          if(!events.some(e=>e.kind==='Task'&&e.item.id===a.id)){
            events.push({kind:'Task',item:a,weeklyOccurrence:false,flexible:true});
          }
        }
      });
    }

    return events;
  }

  function tagsOn(date){
    return state.calendarTags.filter(t=>t.startDate<=date&&t.endDate>=date);
  }

  function monthTitle(d){
    return d.toLocaleDateString(undefined,{month:'long',year:'numeric'});
  }

  function calendarPage(){
    let y=calendarCursor.getFullYear();
    let m=calendarCursor.getMonth();
    let monthStart=new Date(y,m,1);
    let startOffset=monthStart.getDay();
    let gridStart=new Date(y,m,1-startOffset);
    let cells='';

    for(let i=0;i<42;i++){
      let d=new Date(gridStart);
      d.setDate(d.getDate()+i);
      let iso=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
      let outside=d.getMonth()!==m;
      let events=calendarEvents(iso,false);
      let tags=tagsOn(iso);
      let today=iso===todayISO();
      let selected=iso===calendarSelectedDate;

      cells+=`
        <button class="calendar-day ${outside?'outside':''} ${today?'today':''} ${selected?'selected':''}" data-calendar-date="${iso}">
          <div class="day-number">${d.getDate()}</div>
          ${tags.slice(0,2).map(t=>`<span class="calendar-chip tag" style="background:${esc(t.color||'#a78bfa')}">${esc(t.name)}</span>`).join('')}
          ${events.slice(0,2).map(ev=>`
            <span class="calendar-chip ${ev.kind==='Hangout'||ev.kind==='Group Hangout'?'event':overdue(ev.item)?'overdue-chip':'event'}" title="${esc(ev.item.title||ev.item.plan)}">
              ${ev.kind==='Mission'?'◆':ev.kind==='Mission Plan Task'?'◇':ev.kind==='Confidant Task'?'◉':ev.kind==='Hangout'?'♥':ev.kind==='Group Hangout'?'★':'●'}
              ${esc(ev.item.title||ev.item.plan)}
            </span>
          `).join('')}
          ${(tags.length+events.length>4)?`<span class="calendar-more">+${tags.length+events.length-4} more</span>`:''}
        </button>`;
    }

    const selectedEvents=calendarEvents(calendarSelectedDate,true);

    return `
      <div class="topline"><h2>Calendar</h2><button class="btn tiny" data-add-calendar-tag>+ Add date tag</button></div>
      <div class="calendar-toolbar">
        <div class="actions" style="margin:0">
          <button class="btn tiny secondary" data-calendar-prev>‹</button>
          <button class="btn tiny secondary" data-calendar-today>Today</button>
          <button class="btn tiny secondary" data-calendar-next>›</button>
        </div>
        <div class="calendar-heading">${esc(monthTitle(calendarCursor))}</div>
      </div>
      <div class="calendar-weekdays">
        <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div>
      </div>
      <div class="calendar-grid">${cells}</div>
      <div class="calendar-legend">
 <span class="pill">● Task / weekly weekday task</span>
        <span class="pill">◉ Confidant task deadline</span>
        <span class="pill">◆ Mission deadline</span>
        <span class="pill">◇ Mission plan task deadline</span>
        <span class="pill">♥ Hangout</span>
        <span class="pill">★ Group hangout</span>
        <span class="pill">Colored label = date tag</span>
      </div>

      <div class="panel">
        <div class="topline">
          <div><h3>Selected date</h3><div class="sub small">${esc(dateLabel(calendarSelectedDate))}</div></div>
          <button class="btn tiny secondary" data-add-calendar-tag>+ Add tag</button>
        </div>

        ${tagsOn(calendarSelectedDate).map(t=>`
          <article class="item">
            <span class="pill" style="background:${esc(t.color)};color:#17121f">${esc(t.name)}</span>
            <div class="sub small">${esc(dateLabel(t.startDate))} – ${esc(dateLabel(t.endDate))}</div>
            <div class="actions">
              <button class="btn tiny secondary" data-edit-calendar-tag="${t.id}">Edit tag</button>
              <button class="btn tiny danger" data-delete-calendar-tag="${t.id}">Delete</button>
            </div>
          </article>
        `).join('')||'<p class="empty">No tags on this date.</p>'}

        ${selectedEvents.map(ev=>{
          const isHangout=ev.kind==='Hangout'||ev.kind==='Group Hangout';
          const title=ev.item.title||ev.item.plan||'';
          const done=isHangout?!!ev.item.completedAt:isDone(ev.item);
          const flexible=!!ev.flexible;
          const deadline=ev.item.recurrence==='Deadline';

          let status=flexible
            ?`${ev.item.recurrence} · Flexible schedule`
            :ev.weeklyOccurrence
              ?'Weekly occurrence'
              :done
                ?'Completed'
                :isHangout
                  ?'Scheduled hangout'
                  :'Deadline';

          if(deadline){
            status+=` · ${normalizeDeadlineType(ev.item.deadlineType)==='OnDate'?'On the Date':'Until the Date'}`;
          }

          return `
            <article class="item">
              <b>
                ${ev.kind==='Mission'?'Mission':
                  ev.kind==='Mission Plan Task'?'Mission plan task':
                  ev.kind==='Confidant Task'?'Confidant task':
                  ev.kind==='Hangout'?'Hangout':
                  ev.kind==='Group Hangout'?'Group hangout':'Task'}:
                ${esc(title)}
              </b>
              <div class="sub small">
                ${ev.item.priority?esc(ev.item.priority)+' priority · ':''}
                ${esc(status)}
                ${overdue(ev.item)?' · OVERDUE':''}
                ${isHangout&&done?' · Completed':''}
              </div>
              ${ev.kind==='Mission Plan Task'?`<div class="sub small">Mission: ${esc(ev.mission.title)}</div>`:''}
              <div class="actions">
                ${ev.kind==='Confidant Task'
                  ?`<button class="btn tiny secondary" data-calendar-confidant-task="${ev.confidant.id}">Open Confidant</button>`
                  :ev.kind==='Hangout'
                    ?`<button class="btn tiny secondary" data-calendar-hangout="${ev.confidant.id}" data-id="${ev.item.id}">Open hangout</button>`
                    :ev.kind==='Group Hangout'
                      ?`<button class="btn tiny secondary" data-calendar-group-hangout="${ev.group.id}" data-id="${ev.item.id}">Open group hangout</button>`
                      :ev.kind==='Mission Plan Task'
                        ?`<button class="btn tiny secondary" data-calendar-plan-task="${ev.mission.id}" data-id="${ev.item.id}">Open plan task</button>`
                        :`<button class="btn tiny secondary" data-calendar-event="${ev.kind}" data-id="${ev.item.id}">Open ${ev.kind.toLowerCase()}</button>`}
              </div>
            </article>`;
        }).join('')||'<p class="empty">No tasks, missions, or hangouts on this date.</p>'}

        <p class="note">Daily and ordinary Weekly tasks are listed here as flexible tasks. They do not create calendar-day chips. An ordinary Weekly task can be completed once on any day during its week.</p>
      </div>
    `;
  }

  function calendarTagForm(tag){
    let t=tag||{name:'',color:'#a78bfa',startDate:calendarSelectedDate,endDate:calendarSelectedDate};

    modal(`${tag?'Edit':'Add'} Calendar Tag`,`
      ${field('Tag name','name',t.name)}
      <label>Tag color</label>
      <input type="color" name="color" value="${esc(t.color||'#a78bfa')}">
      <div class="fieldrow">
        ${field('Start date','startDate',t.startDate,'date')}
        ${field('End date','endDate',t.endDate,'date')}
      </div>
      <p class="formhint">This colored tag will appear on every date in the selected range.</p>
    `,f=>{
      let name=f.get('name').trim(),start=f.get('startDate'),end=f.get('endDate');
      if(!name||!start||!end)return;

      if(start>end){
        alert('The end date must be the same as or later than the start date.');
        return;
      }

      let data={
        id:t.id||uid(),
        name,
        color:f.get('color')||'#a78bfa',
        startDate:start,
        endDate:end
      };

      let i=state.calendarTags.findIndex(x=>x.id===data.id);
      if(i<0)state.calendarTags.push(data);
      else state.calendarTags[i]=data;

      calendarSelectedDate=start;
      save();closeModal();render();
    });
  }

  /* SCHOOL */
  function normalizeSchoolTask(task,study=false){
    const t=task&&typeof task==='object'?task:{};
    const recurrence=['One-time','Daily','Weekly','Weekly-specific','Deadline'].includes(t.recurrence)?t.recurrence:'One-time';
    return {
      ...t,id:t.id||uid(),title:String(t.title||''),recurrence,
      dueDate:String(t.dueDate||''),deadlineType:study?'OnDate':normalizeDeadlineType(t.deadlineType),
      priority:['Low','Medium','High'].includes(t.priority)?t.priority:'Medium',
      weekdays:Array.isArray(t.weekdays)?t.weekdays:[],
      multiComplete:!!t.multiComplete,
      requiredCompletions:t.multiComplete?Math.max(2,Math.min(30,Math.floor(Number(t.requiredCompletions||2)))):1,
      completionCount:Math.max(0,Number(t.completionCount||0)),completionPeriod:String(t.completionPeriod||''),completedWeekdays:Array.isArray(t.completedWeekdays)?t.completedWeekdays:[],
      isCompleted:!!t.isCompleted
    };
  }

  function schoolPeriodKey(t){
    if(t.recurrence==='Daily')return period('Daily');
    if(t.recurrence==='Weekly'||t.recurrence==='Weekly-specific')return sundayWeekPeriod();
    return 'once';
  }

  function schoolTaskCount(t){
    if(['Daily','Weekly','Weekly-specific'].includes(t.recurrence)&&t.completionPeriod!==schoolPeriodKey(t))return 0;
    return Math.max(0,Number(t.completionCount||0));
  }

  function schoolTaskDone(t){
    if(t.recurrence==='Weekly-specific')return schoolTaskCount(t)>=Math.max(1,(t.weekdays||[]).length);
    if(t.recurrence==='Daily'||t.recurrence==='Weekly')return schoolTaskCount(t)>=Math.max(1,Number(t.requiredCompletions||1));
    return !!t.isCompleted;
  }

  function schoolTaskCanComplete(t,study=false){
    if(t.recurrence==='Weekly-specific'){
      const day=new Date().getDay();
      return (t.weekdays||[]).includes(day)&&!(t.completionPeriod===schoolTaskPeriodKey(t)&&(t.completedWeekdays||[]).includes(day));
    }
    if(t.recurrence!=='Deadline'||!t.dueDate)return true;
    if(study||normalizeDeadlineType(t.deadlineType)==='OnDate')return todayISO()===t.dueDate;
    return todayISO()<=t.dueDate;
  }

  function schoolTaskForm(subject,kind,item=null,exam=null){
    const study=kind==='Study Day';
    const old=item||{title:study?`Study for ${exam?.name||'exam'}`:'',recurrence:study?'Deadline':'One-time',dueDate:study?(exam?.date||todayISO()):'',deadlineType:study?'OnDate':'UntilDate',priority:'Medium',weekdays:[],multiComplete:false,requiredCompletions:2,completionCount:0,examId:exam?.id||''};
    const options=[
      {value:'One-time',label:'One-time'},
      {value:'Daily',label:'Daily'},
      {value:'Weekly',label:'Weekly'},
      {value:'Weekly-specific',label:'Weekly (specific weekdays)'},
      {value:'Deadline',label:'Deadline'}
    ];
    const recurrence=study?'Deadline':old.recurrence;
    modal(`${item?'Edit':'Add'} ${kind}`,`
      ${field(`${kind} name`,'title',old.title||'')}
      ${select('Frequency','recurrence',options,recurrence)}
      <div id="school-task-deadline">${field('Due date','dueDate',old.dueDate||'','date')}
        ${study?'<p class="formhint">Study days can only be completed on the selected date.</p>':deadlineTypeField(old.deadlineType||'UntilDate')}
      </div>
      <div id="school-weekdays" class="weekday-options">
        <b>Repeat on these weekdays</b>
        <div class="weekday-grid">${WEEKDAYS.map((d,i)=>`<div class="weekday-check"><input type="checkbox" name="schoolWeekday" value="${i}" ${(old.weekdays||[]).includes(i)?'checked':''}><label>${d}</label></div>`).join('')}</div>
      </div>
      ${select('Priority','priority',['Low','Medium','High'],old.priority||'Medium')}
      <div class="weekday-options">
        <label class="membercheck"><input type="checkbox" name="multiComplete" value="yes" ${old.multiComplete?'checked':''}><span>Require multiple completions</span></label>
        ${field('Number of completions','requiredCompletions',old.requiredCompletions||2,'number','min="2" max="30" step="1"')}
      </div>
    `,f=>{
      const title=String(f.get('title')||'').trim();if(!title)return;
      const selected=f.get('recurrence');
      const dueDate=selected==='Deadline'?String(f.get('dueDate')||''):'';
      if(selected==='Deadline'&&!dueDate){alert('Choose a due date.');return;}
      const weekdays=selected==='Weekly-specific'?f.getAll('schoolWeekday').map(Number):[];
      if(selected==='Weekly-specific'&&!weekdays.length){alert('Select at least one weekday.');return;}
      const multiComplete=f.get('multiComplete')==='yes';
      const requiredCompletions=multiComplete?Math.max(2,Math.min(30,Math.floor(Number(f.get('requiredCompletions')||2)))):1;
      const deadlineType=study?'OnDate':normalizeDeadlineType(f.get('deadlineType'));
      const changed=!item||old.recurrence!==selected||old.dueDate!==dueDate||old.deadlineType!==deadlineType||!!old.multiComplete!==multiComplete||Number(old.requiredCompletions||1)!==requiredCompletions;
      const updated={...old,id:old.id||uid(),title,recurrence:selected,dueDate,deadlineType,priority:f.get('priority'),weekdays,multiComplete,requiredCompletions,...(study?{examId:old.examId||exam?.id||''}:{}) ,
        completionCount:changed?0:schoolTaskCount(old),completionPeriod:changed?'':(old.completionPeriod||''),completedWeekdays:changed?[]:(Array.isArray(old.completedWeekdays)?old.completedWeekdays:[]),isCompleted:changed?false:!!old.isCompleted};
      const list=study?subject.studyDays:subject.homework;
      const index=list.findIndex(x=>x.id===updated.id);if(index<0)list.push(updated);else list[index]=updated;
      save();closeModal();render();
    });
    const rec=$('select[name="recurrence"]',modalRoot),dateBox=$('#school-task-deadline',modalRoot),daysBox=$('#school-weekdays',modalRoot),multi=$('input[name="multiComplete"]',modalRoot),count=$('input[name="requiredCompletions"]',modalRoot);
    const sync=()=>{if(dateBox)dateBox.hidden=rec.value!=='Deadline';if(daysBox)daysBox.hidden=rec.value!=='Weekly-specific';if(count)count.disabled=!multi.checked||rec.value==='Weekly-specific';};
    rec?.addEventListener('change',sync);multi?.addEventListener('change',sync);sync();
  }

  function schoolExamForm(subject,exam=null){
    const e=exam||{name:'',date:todayISO(),material:''};
    modal(`${exam?'Edit':'Add'} Exam`,`${field('Exam name','name',e.name||'')}${field('Exam date','date',e.date||todayISO(),'date')}${area('Exam material / topics','material',e.material||'')}`,f=>{
      const name=String(f.get('name')||'').trim(),date=String(f.get('date')||'');if(!name||!date){alert('Enter an exam name and date.');return;}
      const data={...e,id:e.id||uid(),name,date,material:String(f.get('material')||'').trim()};
      const i=subject.exams.findIndex(x=>x.id===data.id);if(i<0)subject.exams.push(data);else subject.exams[i]=data;
      save();closeModal();render();
    });
  }

  function schoolSubjectForm(subject=null){
    const s=subject||{name:'',teacher:''};
    modal(`${subject?'Edit':'Add'} Subject`,`${field('Subject name','name',s.name||'')}${field('Teacher name','teacher',s.teacher||'')}`,f=>{
      const name=String(f.get('name')||'').trim();if(!name)return;
      if(subject)Object.assign(subject,{name,teacher:String(f.get('teacher')||'').trim()});
      else state.school.subjects.push({id:uid(),name,teacher:String(f.get('teacher')||'').trim(),homework:[],exams:[],studyDays:[]});
      save();closeModal();render();
    });
  }

  function schoolTimetableSettings(){
    const days=state.school.schoolDays;
    modal('School Timetable Settings',`
      <p class="formhint">Choose the weekdays on which you have school. Each selected day has its own timetable and number of periods.</p>
      <div class="weekday-grid">${WEEKDAYS.map((d,i)=>`<div class="weekday-check"><input type="checkbox" name="schoolDay" value="${i}" ${days.includes(i)?'checked':''}><label>${d}</label></div>`).join('')}</div>
    `,f=>{
      const selected=f.getAll('schoolDay').map(Number);if(!selected.length){alert('Select at least one school day.');return;}
      state.school.schoolDays=selected;
      selected.forEach(day=>{if(!Array.isArray(state.school.timetable[day]))state.school.timetable[day]=[];});
      save();closeModal();render();
    });
  }

  function schoolDayTimetableForm(day){
    const existing=Array.isArray(state.school.timetable[day])?state.school.timetable[day]:[];
    let drafts=existing.map(p=>({...p}));
    const subjectOptions=[{value:'',label:'No subject'},...state.school.subjects.map(s=>({value:s.id,label:s.name}))];
    const renderPeriods=()=>drafts.map((p,i)=>`<div class="school-period" data-period-index="${i}">
      <div><label>Period name</label><input name="periodName" value="${esc(p.name||`Period ${i+1}`)}"></div>
      <div><label>Subject</label><select name="periodSubject">${subjectOptions.map(o=>`<option value="${esc(o.value)}" ${o.value===(p.subjectId||'')?'selected':''}>${esc(o.label)}</option>`).join('')}</select></div>
      <div><label>Start time</label><input type="time" name="periodStart" value="${esc(p.start||'08:00')}"></div>
      <div><label>End time</label><input type="time" name="periodEnd" value="${esc(p.end||'08:45')}"></div>
      <div class="actions" style="grid-column:1/-1"><button type="button" class="btn tiny danger" data-remove-school-period="${i}">Remove period</button></div>
    </div>`).join('');
    modal(`${WEEKDAYS[day]} Timetable`,`<div id="school-period-editor">${renderPeriods()}</div><button type="button" class="btn tiny secondary" id="add-school-period">+ Add period</button>`,f=>{
      const rows=Array.from(modalRoot.querySelectorAll('.school-period')).map(el=>({id:existing[Number(el.dataset.periodIndex)]?.id||uid(),name:el.querySelector('[name="periodName"]').value.trim(),subjectId:el.querySelector('[name="periodSubject"]').value,start:el.querySelector('[name="periodStart"]').value,end:el.querySelector('[name="periodEnd"]').value}));
      if(rows.some(p=>!p.name||!p.start||!p.end||p.end<=p.start)){alert('Each period needs a name, subject selection, start time, and end time later than its start.');return;}
      state.school.timetable[day]=rows;save();closeModal();render();
    });
    const host=$('#school-period-editor',modalRoot);
    $('#add-school-period',modalRoot).onclick=()=>{
      const rows=Array.from(host.querySelectorAll('.school-period')).map(el=>({name:el.querySelector('[name="periodName"]').value,subjectId:el.querySelector('[name="periodSubject"]').value,start:el.querySelector('[name="periodStart"]').value,end:el.querySelector('[name="periodEnd"]').value}));
      rows.push({name:`Period ${rows.length+1}`,subjectId:'',start:'08:00',end:'08:45'});drafts=rows;host.innerHTML=renderPeriods();wireRemove();
    };
    const wireRemove=()=>host.querySelectorAll('[data-remove-school-period]').forEach(btn=>btn.onclick=()=>{const rows=Array.from(host.querySelectorAll('.school-period')).map(el=>({name:el.querySelector('[name="periodName"]').value,subjectId:el.querySelector('[name="periodSubject"]').value,start:el.querySelector('[name="periodStart"]').value,end:el.querySelector('[name="periodEnd"]').value}));rows.splice(Number(btn.dataset.removeSchoolPeriod),1);drafts=rows;host.innerHTML=renderPeriods();wireRemove();});
    wireRemove();
  }

  function completeSchoolTask(subject,kind,item){
    const study=kind==='Study Day';
    if(schoolTaskDone(item))return;
    if(item.recurrence==='Deadline'&&!schoolTaskCanComplete(item,study)){
      alert(study||item.deadlineType==='OnDate'?`This ${kind.toLowerCase()} can only be completed on ${dateLabel(item.dueDate)}.`:`This item can be completed only up to ${dateLabel(item.dueDate)}.`);return;
    }
    const count=schoolTaskCount(item),required=Math.max(1,Number(item.requiredCompletions||1));
    if(count+1<required){item.completionCount=count+1;item.completionPeriod=schoolPeriodKey(item);save();render();return;}
    item.completionCount=required;item.completionPeriod=schoolPeriodKey(item);item.isCompleted=true;save();render();
  }

  function schoolSubjectPage(subject){
    const taskCard=(t,kind)=>{
      const done=schoolTaskDone(t),count=schoolTaskCount(t),required=Math.max(1,Number(t.requiredCompletions||1));
      const specific=t.recurrence==='Weekly-specific';
      const deadline=t.recurrence==='Deadline';
      const available=!deadline||schoolTaskCanComplete(t,kind==='Study Day');
      const recurrenceLabel=specific?'Weekly (specific weekdays)':t.recurrence;
      return `<article class="item ${deadline&&t.dueDate&&t.dueDate<todayISO()&&!done?'is-overdue':''}">
        <b>${esc(t.title)}</b><div class="activity-meta"><span class="pill">${esc(recurrenceLabel)}</span><span class="pill">${esc(t.priority)} priority</span>${deadline?`<span class="pill">Due ${esc(dateLabel(t.dueDate))} · ${kind==='Study Day'||t.deadlineType==='OnDate'?'On the Date':'Until the Date'}</span>`:''}${specific?`<span class="pill">${t.weekdays.map(d=>WEEKDAYS[d].slice(0,3)).join(', ')}</span>`:''}</div>
        ${done?'<div class="small done">✓ Completed</div>':`<div class="actions"><button class="btn tiny" data-school-complete="${subject.id}" data-kind="${kind}" data-id="${t.id}" ${available?'':'disabled'}>${required>1?`Completion ${count+1} of ${required}`:'Complete'}</button></div>${t.recurrence==='Weekly-specific'?`<div class="completion-progress">${count} / ${(t.weekdays||[]).length} selected weekdays completed this week.</div>`:required>1?`<div class="completion-progress">${count} / ${required} completions</div>`:''}${!available?`<div class="completion-progress">${kind==='Study Day'||t.deadlineType==='OnDate'?'Available only on the due date.':'The deadline has passed.'}</div>`:''}`}
        <div class="actions"><button class="btn tiny secondary" data-school-edit="${subject.id}" data-kind="${kind}" data-id="${t.id}">Edit</button><button class="btn tiny danger" data-school-delete="${subject.id}" data-kind="${kind}" data-id="${t.id}">Delete</button></div>
      </article>`;
    };
    return `<div class="topline"><button class="btn tiny secondary" data-school-back>← School</button><div class="actions"><button class="btn tiny secondary" data-school-edit-subject="${subject.id}">Edit subject</button><button class="btn tiny danger" data-school-delete-subject="${subject.id}">Delete subject</button></div></div>
      <div class="panel"><h2>${esc(subject.name)}</h2><div class="sub">Teacher: ${esc(subject.teacher||'Not specified')}</div></div>
      <div class="panel"><div class="topline"><h3>HOMEWORK</h3><button class="btn tiny" data-school-add="${subject.id}" data-kind="Homework">+ Add homework</button></div>${subject.homework.length?subject.homework.map(t=>taskCard(t,'Homework')).join(''):'<p class="empty">No homework yet.</p>'}</div>
      <div class="panel"><div class="topline"><h3>EXAMS</h3><button class="btn tiny" data-school-add-exam="${subject.id}">+ Add exam</button></div>${subject.exams.length?subject.exams.map(e=>`<article class="item"><b>${esc(e.name)}</b><div class="sub small">${esc(dateLabel(e.date))}</div>${e.material?`<p class="text-content">${esc(e.material)}</p>`:''}<div class="actions"><button class="btn tiny secondary" data-school-edit-exam="${subject.id}" data-id="${e.id}">Edit</button><button class="btn tiny danger" data-school-delete-exam="${subject.id}" data-id="${e.id}">Delete</button><button class="btn tiny" data-school-add-study="${subject.id}" data-exam-id="${e.id}">+ Add study day</button></div></article>`).join(''):'<p class="empty">No exams yet.</p>'}</div>
      <div class="panel"><div class="topline"><h3>STUDY DAYS</h3><span class="sub small">Linked to an exam</span></div>${subject.studyDays.length?subject.studyDays.map(t=>{const ex=byId(subject.exams,t.examId);return `<article class="item"><div class="sub small">Exam: ${esc(ex?.name||'Exam removed')}</div>${taskCard(t,'Study Day')}</article>`;}).join(''):'<p class="empty">No study days yet. Add one from an exam above.</p>'}</div>`;
  }

  function schoolPage(){
    const days=state.school.schoolDays.slice().sort((a,b)=>a-b);
    return `<div class="topline"><h2>School</h2><div class="actions"><button class="btn tiny secondary" data-school-calendar>School Calendar</button><button class="btn tiny secondary" data-school-timetable-settings>Timetable settings</button></div></div>
      <div class="panel"><div class="topline"><h3>WEEKLY TIMETABLE</h3><span class="sub small">${days.length} school days</span></div>${days.map(day=>{const periods=state.school.timetable[day]||[];return `<div class="school-day-card"><div class="topline"><b>${WEEKDAYS[day]}</b><button class="btn tiny secondary" data-school-edit-day="${day}">Edit timetable (${periods.length} periods)</button></div>${periods.length?periods.map(p=>`<div class="item"><b>${esc(p.name)}</b><div class="sub small">${esc(p.start)}–${esc(p.end)} · ${esc(byId(state.school.subjects,p.subjectId)?.name||'No subject')}</div></div>`).join(''):'<p class="empty">No periods set for this day.</p>'}</div>`;}).join('')}</div>
      <div class="panel"><div class="topline"><h3>SUBJECTS</h3><button class="btn tiny" data-school-add-subject>+ Add subject</button></div>${state.school.subjects.length?state.school.subjects.map(s=>`<details class="activity-section"><summary>${esc(s.name)} <span class="sub small">${esc(s.teacher||'Teacher not set')} · ${s.homework.length} homework · ${s.exams.length} exams</span></summary><div class="activity-section-content"><p class="note">Teacher: ${esc(s.teacher||'Not specified')}</p><div class="actions"><button class="btn tiny" data-school-open-subject="${s.id}">Open subject</button><button class="btn tiny secondary" data-school-edit-subject="${s.id}">Edit subject</button></div><div class="sub small">Homework: ${s.homework.filter(t=>!schoolTaskDone(t)).length} incomplete · Exams: ${s.exams.length} · Study days: ${s.studyDays.length}</div></div></details>`).join(''):'<p class="empty">Add your first subject to start organizing homework and exams.</p>'}</div>`;
  }

  let schoolCalendarCursor=new Date(),schoolCalendarSelected=todayISO();
  function schoolCalendarEvents(date){
    const events=[];
    state.school.subjects.forEach(s=>{
      s.exams.forEach(e=>{if(e.date===date)events.push({kind:'Exam',subject:s,item:e});});
      s.homework.forEach(t=>{
        const day=new Date(dateUTC(date)).getUTCDay();
        const occurs=t.recurrence==='Daily'||(t.recurrence==='Weekly'&&day===0)||(t.recurrence==='Weekly-specific'&&(t.weekdays||[]).includes(day))||(t.recurrence==='Deadline'&&t.dueDate===date)||(t.recurrence==='One-time'&&t.dueDate===date);
        if(occurs)events.push({kind:'Homework',subject:s,item:t});
      });
      s.studyDays.forEach(t=>{const day=new Date(dateUTC(date)).getUTCDay();const occurs=t.recurrence==='Daily'||(t.recurrence==='Weekly'&&day===0)||(t.recurrence==='Weekly-specific'&&(t.weekdays||[]).includes(day))||(t.recurrence==='Deadline'&&t.dueDate===date);if(occurs)events.push({kind:'Study Day',subject:s,item:t});});
    });
    return events;
  }

  function schoolCalendarPage(){
    const y=schoolCalendarCursor.getFullYear(),m=schoolCalendarCursor.getMonth(),first=new Date(y,m,1),gridStart=new Date(y,m,1-first.getDay());let cells='';
    for(let i=0;i<42;i++){
      const d=new Date(gridStart);d.setDate(d.getDate()+i);const iso=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;const events=schoolCalendarEvents(iso);
      cells+=`<button class="calendar-day ${d.getMonth()!==m?'outside':''} ${iso===todayISO()?'today':''} ${iso===schoolCalendarSelected?'selected':''}" data-school-date="${iso}"><div class="day-number">${d.getDate()}</div>${events.slice(0,3).map(e=>`<span class="calendar-chip event">${e.kind==='Exam'?'◆':e.kind==='Study Day'?'◉':'●'} ${esc(e.item.name||e.item.title)}</span>`).join('')}${events.length>3?`<span class="calendar-more">+${events.length-3} more</span>`:''}</button>`;
    }
    const selected=schoolCalendarEvents(schoolCalendarSelected);
    return `<div class="topline"><button class="btn tiny secondary" data-school-back>← School</button><h2>School Calendar</h2></div><div class="calendar-toolbar"><div class="actions" style="margin:0"><button class="btn tiny secondary" data-school-cal-prev>‹</button><button class="btn tiny secondary" data-school-cal-today>Today</button><button class="btn tiny secondary" data-school-cal-next>›</button></div><div class="calendar-heading">${esc(monthTitle(schoolCalendarCursor))}</div></div><div class="calendar-weekdays"><div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div></div><div class="calendar-grid">${cells}</div><div class="panel"><h3>Selected date · ${esc(dateLabel(schoolCalendarSelected))}</h3>${selected.length?selected.map(e=>`<div class="school-calendar-event"><b>${e.kind}: ${esc(e.item.name||e.item.title)}</b><div class="sub small">${esc(e.subject.name)}</div>${e.kind==='Exam'&&e.item.material?`<p class="text-content">${esc(e.item.material)}</p>`:''}<div class="actions"><button class="btn tiny secondary" data-school-open-subject="${e.subject.id}">Open subject</button></div></div>`).join(''):'<p class="empty">No school events on this date.</p>'}</div>`;
  }

  function settingsPage(){
    return `
      <div class="panel">
        <h2>Appearance</h2>
        <p class="note">Choose the main accent color for Phantom Life. Your choice is saved on this device.</p>
        <div class="swatches">
          ${Object.entries(THEMES).map(([key,t])=>`
            <button type="button" class="swatch ${state.theme===key?'active':''}" data-theme="${key}">
              <i style="background:${t.dark}"></i>
              <span>${t.name}</span>
              ${state.theme===key?'<span class="grow" style="text-align:right">✓</span>':''}
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }

  function backupPage(){
    return `
      <div class="panel">
        <h2>Encrypted Backup</h2>
        <p class="note">Export an encrypted copy of your Phantom Life data to move it to another device. Your data remains stored locally on this device unless you export it.</p>
        <button class="btn" id="export-backup">Export encrypted backup</button>
        <label>Restore from encrypted backup file</label>
        <input type="file" id="restore-file" accept="application/json,.json">
        <p class="note">Keep the backup file and password somewhere safe. Clearing website data can erase local progress.</p>
      </div>
    `;
  }

  function applyTheme(){
    let t=THEMES[state.theme]||THEMES.purple;
    document.documentElement.style.setProperty('--purple',t.light);
    document.documentElement.style.setProperty('--purple2',t.dark);
  }

  function render(){
    tabs.innerHTML=[
      ['home','Home'],
      ['tasks','Tasks'],
      ['missions','Missions'],
      ['calendar','Calendar'],
      ['stats','Stats'],
      ['confidants','Confidants'],
      ['school','School'],
      ['settings','Settings'],
      ['backup','Backup']
    ].map(([k,v])=>`
      <button data-tab="${k}" class="${tab===k?'active':''}">${v}</button>
    `).join('');

    if(activeConfidant){
      let c=state.confidants.find(x=>x.id===activeConfidant);
      if(!c)activeConfidant=null;
      else{
        view.innerHTML=confProfile(c);
        return;
      }
    }

    if(activeGroup){
      let g=state.groups.find(x=>x.id===activeGroup);
      if(!g)activeGroup=null;
      else{
        view.innerHTML=groupProfile(g);
        return;
      }
    }

    view.innerHTML=
      tab==='home'?homePage():
      tab==='tasks'?activityPage('Task'):
      tab==='missions'?activityPage('Mission'):
      tab==='calendar'?calendarPage():
      tab==='stats'?statsPage():
      tab==='confidants'?confPage():
      tab==='school'?schoolPage():
      tab==='settings'?settingsPage():
      backupPage();
  }

  function byId(list,id){
    return (list||[]).find(x=>x.id===id);
  }

  document.addEventListener('click',e=>{
    let b=e.target.closest('button');
    if(!b)return;

    if(b.dataset.theme&&THEMES[b.dataset.theme]){
      state.theme=b.dataset.theme;
      save();applyTheme();render();
      return;
    }

    if(b.dataset.tab){
      tab=b.dataset.tab;
      activeConfidant=null;
      activeGroup=null;
      render();
      return;
    }

    if(b.dataset.schoolBack){tab='school';render();return;}
    if(b.hasAttribute('data-school-add-subject')){schoolSubjectForm();return;}
    if(b.dataset.schoolOpenSubject){const s=byId(state.school.subjects,b.dataset.schoolOpenSubject);if(s){activeConfidant=null;activeGroup=null;view.innerHTML=schoolSubjectPage(s);}return;}
    if(b.dataset.schoolEditSubject){const s=byId(state.school.subjects,b.dataset.schoolEditSubject);if(s)schoolSubjectForm(s);return;}
    if(b.dataset.schoolDeleteSubject){const s=byId(state.school.subjects,b.dataset.schoolDeleteSubject);if(s&&confirm(`Delete subject "${s.name}" and its school records?`)){state.school.subjects=state.school.subjects.filter(x=>x.id!==s.id);Object.keys(state.school.timetable).forEach(day=>state.school.timetable[day].forEach(p=>{if(p.subjectId===s.id)p.subjectId='';}));save();render();}return;}
    if(b.dataset.schoolAdd){const s=byId(state.school.subjects,b.dataset.schoolAdd);if(s)schoolTaskForm(s,b.dataset.kind);return;}
    if(b.dataset.schoolEdit){const s=byId(state.school.subjects,b.dataset.schoolEdit);const list=s?(b.dataset.kind==='Study Day'?s.studyDays:s.homework):[];const t=byId(list,b.dataset.id);if(s&&t)schoolTaskForm(s,b.dataset.kind,t);return;}
    if(b.dataset.schoolDelete){const s=byId(state.school.subjects,b.dataset.schoolDelete);const study=b.dataset.kind==='Study Day';const list=s?(study?s.studyDays:s.homework):[];if(s&&confirm(`Delete this ${b.dataset.kind.toLowerCase()}?`)){const t=byId(list,b.dataset.id);if(t){const target=study?s.studyDays:s.homework;const i=target.findIndex(x=>x.id===t.id);if(i>=0)target.splice(i,1);}save();render();}return;}
    if(b.dataset.schoolComplete){const s=byId(state.school.subjects,b.dataset.schoolComplete);const study=b.dataset.kind==='Study Day';const t=s?byId(study?s.studyDays:s.homework,b.dataset.id):null;if(s&&t)completeSchoolTask(s,b.dataset.kind,t);return;}
    if(b.dataset.schoolAddExam){const s=byId(state.school.subjects,b.dataset.schoolAddExam);if(s)schoolExamForm(s);return;}
    if(b.dataset.schoolEditExam){const s=byId(state.school.subjects,b.dataset.schoolEditExam);const exam=s?byId(s.exams,b.dataset.id):null;if(s&&exam)schoolExamForm(s,exam);return;}
    if(b.dataset.schoolDeleteExam){const s=byId(state.school.subjects,b.dataset.schoolDeleteExam);const exam=s?byId(s.exams,b.dataset.id):null;if(s&&exam&&confirm('Delete this exam? Its linked study days will remain but will show that the exam was removed.')){s.exams=s.exams.filter(x=>x.id!==exam.id);save();render();}return;}
    if(b.dataset.schoolAddStudy){const s=byId(state.school.subjects,b.dataset.schoolAddStudy);const exam=s?byId(s.exams,b.dataset.examId):null;if(s&&exam)schoolTaskForm(s,'Study Day',null,exam);return;}
    if(b.dataset.schoolTimetableSettings){schoolTimetableSettings();return;}
    if(b.dataset.schoolEditDay!=null){schoolDayTimetableForm(Number(b.dataset.schoolEditDay));return;}
    if(b.hasAttribute('data-school-calendar')){schoolCalendarCursor=new Date();schoolCalendarSelected=todayISO();view.innerHTML=schoolCalendarPage();return;}
    if(b.hasAttribute('data-school-cal-prev')){schoolCalendarCursor.setMonth(schoolCalendarCursor.getMonth()-1);view.innerHTML=schoolCalendarPage();return;}
    if(b.hasAttribute('data-school-cal-next')){schoolCalendarCursor.setMonth(schoolCalendarCursor.getMonth()+1);view.innerHTML=schoolCalendarPage();return;}
    if(b.hasAttribute('data-school-cal-today')){schoolCalendarCursor=new Date();schoolCalendarSelected=todayISO();view.innerHTML=schoolCalendarPage();return;}
    if(b.dataset.schoolDate){schoolCalendarSelected=b.dataset.schoolDate;view.innerHTML=schoolCalendarPage();return;}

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

    if(b.dataset.openTaskDetails){
      const a=byId(state.tasks,b.dataset.id);
      if(a)detailsDialog(a.title,[{label:'Description',value:a.description||''}]);
      return;
    }

    if(b.dataset.openMissionDetails){
      const a=byId(state.missions,b.dataset.id);
      if(a)missionDetailsDialog(a);
      return;
    }

    if(b.dataset.addMissionPlanTask){
      const mission=byId(state.missions,b.dataset.addMissionPlanTask);
      if(mission)missionPlanTaskForm(mission);
      return;
    }

    if(b.dataset.editMissionPlanTask){
      const mission=byId(state.missions,b.dataset.editMissionPlanTask);
      const task=mission?byId(mission.planTasks,b.dataset.taskId):null;
      if(mission&&task)missionPlanTaskForm(mission,task);
      return;
    }

    if(b.dataset.deleteMissionPlanTask){
      const mission=byId(state.missions,b.dataset.deleteMissionPlanTask);
      const task=mission?byId(mission.planTasks,b.dataset.taskId):null;
      if(mission&&task)deleteMissionPlanTask(mission,task);
      return;
    }

    if(b.dataset.completePlanTask){
      completePlanTask(b.dataset.completePlanTask,b.dataset.taskId);
      return;
    }

    if(b.dataset.completePlanStep!=null){
      completePlanTask(
        b.dataset.missionId,
        b.dataset.taskId,
        Number(b.dataset.completePlanStep)
      );
      return;
    }

    if(b.dataset.completeWeekday){
      completeActivity('Task',b.dataset.id,Number(b.dataset.completeWeekday));
      return;
    }

    if(b.dataset.completeStep){
      completeActivity('Task',b.dataset.id,null,Number(b.dataset.completeStep));
      return;
    }

    if(b.dataset.cancelActivity){
      cancelActivityThisTime(b.dataset.cancelActivity);
      return;
    }

    if(b.dataset.completeActivity){
      completeActivity(b.dataset.completeActivity,b.dataset.id);
      return;
    }

    if(b.dataset.openMission){
      tab='missions';
      activityForm('Mission',byId(state.missions,b.dataset.openMission));
      return;
    }

    if(b.hasAttribute('data-downgrade-xp')){
      downgradeXPForm();
      return;
    }

    if(b.dataset.downgradeStat){
      let n=b.dataset.downgradeStat;
      let x=state.stats[n]||{level:1,train:0};

      downgradeForm(`Downgrade ${n}`,`${n} Train`,x.train||0,a=>{
        x.train=Math.max(0,Number(x.train||0)-a);
        state.stats[n]=x;
      });
      return;
    }

    if(b.dataset.downgradeConf){
      let c=byId(state.confidants,b.dataset.downgradeConf);
      if(c){
        downgradeForm(`Downgrade ${c.name}`,`${c.name} Confidant points`,c.progressPoints,a=>{
          c.progressPoints=Math.max(0,Number(c.progressPoints||0)-a);
        });
      }
      return;
    }

    if(b.dataset.downgradeGroup){
      let g=byId(state.groups,b.dataset.downgradeGroup);
      if(g){
        downgradeForm(`Downgrade ${g.name}`,`${g.name} group points`,g.progressPoints,a=>{
          g.progressPoints=Math.max(0,Number(g.progressPoints||0)-a);
        });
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
        state.groups.forEach(g=>g.members=g.members.filter(m=>m.confidantID!==b.dataset.deleteConf));
        save();render();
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
        save();render();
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

    if(b.dataset.addHangout){
      let c=byId(state.confidants,b.dataset.addHangout);
      if(!c)return;

      simplePlanForm('Plan Hangout',null,(plan,dueDate)=>{
        c.hangouts.push({
          id:uid(),plan,dueDate,
          whatHappened:'',
          pointsEarned:0,
          xpEarned:0,
          trainRewards:{},
          createdAt:new Date().toISOString(),
          completedAt:null
        });
        save();
      });
      return;
    }

    if(b.dataset.editHangout){
      let c=byId(state.confidants,b.dataset.editHangout);
      let h=c?byId(c.hangouts,b.dataset.id):null;
      if(c&&h)editHangoutForm(c,h);
      return;
    }

    if(b.dataset.completeHangout){
      let c=byId(state.confidants,b.dataset.completeHangout);
      let h=c?byId(c.hangouts,b.dataset.id):null;
      if(c&&h)completeHangoutForm(c,h);
      return;
    }

    if(b.dataset.deleteHangout){
      let c=byId(state.confidants,b.dataset.deleteHangout);
      if(!c)return;

      if(confirm('Delete this hangout?')){
        let h=byId(c.hangouts,b.dataset.id);

        if(h?.completedAt){
          c.progressPoints=Math.max(0,c.progressPoints-(h.pointsEarned||0));
          state.xp=Math.max(0,state.xp-(h.xpEarned||0));
          applyTrainRewardsChange(h.trainRewards,{});
        }

        c.hangouts=c.hangouts.filter(x=>x.id!==b.dataset.id);
        save();render();
      }
      return;
    }

    if(b.dataset.addPersonalTask){
      let c=byId(state.confidants,b.dataset.addPersonalTask);
      if(c)personalTaskForm(c);
      return;
    }

    if(b.dataset.editPersonal){
      let c=byId(state.confidants,b.dataset.editPersonal);
      let t=c?byId(c.tasks,b.dataset.id):null;
      if(c&&t)personalTaskForm(c,t);
      return;
    }

    if(b.dataset.deletePersonal){
      let c=byId(state.confidants,b.dataset.deletePersonal);
      let t=c?byId(c.tasks,b.dataset.id):null;

      if(c&&t&&confirm('Delete this personal task? Any Confidant points and XP earned from it will be removed.')){
        if(t.isCompleted){
          const points=Math.max(0,Number(t.pointsEarned??1));
          const xp=Math.max(0,Number(t.xpEarned??10));
          c.progressPoints=Math.max(0,Number(c.progressPoints||0)-points);
          state.xp=Math.max(0,Number(state.xp||0)-xp);
        }

        c.tasks=c.tasks.filter(x=>x.id!==b.dataset.id);
        save();render();
      }
      return;
    }

    if(b.dataset.addGroupHangout){
      let g=byId(state.groups,b.dataset.addGroupHangout);
      if(!g)return;

      simplePlanForm('Plan Group Hangout',null,(plan,dueDate)=>{
        g.hangouts.push({
          id:uid(),plan,dueDate,
          whatHappened:'',
          groupPointsEarned:0,
          individualPointsEarned:0,
          xpEarned:0,
          trainRewards:{},
          createdAt:new Date().toISOString(),
          completedAt:null
        });
        save();
      });
      return;
    }

    if(b.dataset.editGroupHangout){
      let g=byId(state.groups,b.dataset.editGroupHangout);
      let h=g?byId(g.hangouts,b.dataset.id):null;
      if(g&&h)editGroupHangoutForm(g,h);
      return;
    }

    if(b.dataset.completeGroupHangout){
      let g=byId(state.groups,b.dataset.completeGroupHangout);
      let h=g?byId(g.hangouts,b.dataset.id):null;
      if(g&&h)completeGroupHangoutForm(g,h);
      return;
    }

    if(b.dataset.deleteGroupHangout){
      let g=byId(state.groups,b.dataset.deleteGroupHangout);
      let h=g?byId(g.hangouts,b.dataset.id):null;
      if(!g)return;

      if(confirm('Delete this group hangout?')){
        if(h?.completedAt){
          g.progressPoints=Math.max(0,g.progressPoints-(h.groupPointsEarned||0));
          g.members.forEach(m=>{
            let c=byId(state.confidants,m.confidantID);
            if(c)c.progressPoints=Math.max(0,c.progressPoints-(h.individualPointsEarned||0));
          });
          state.xp=Math.max(0,state.xp-(h.xpEarned||0));
          applyTrainRewardsChange(h.trainRewards,{});
        }

        g.hangouts=g.hangouts.filter(x=>x.id!==b.dataset.id);
        save();render();
      }
      return;
    }

    /* CALENDAR CONTROLS */

    if(b.hasAttribute('data-calendar-prev')){
      calendarCursor.setMonth(calendarCursor.getMonth()-1);
      render();
      return;
    }

    if(b.hasAttribute('data-calendar-next')){
      calendarCursor.setMonth(calendarCursor.getMonth()+1);
      render();
      return;
    }

    if(b.hasAttribute('data-calendar-today')){
      calendarCursor=new Date();
      calendarSelectedDate=todayISO();
      render();
      return;
    }

    if(b.dataset.calendarDate){
      calendarSelectedDate=b.dataset.calendarDate;
      render();
      return;
    }

    if(b.dataset.calendarConfidantTask){
      activeConfidant=b.dataset.calendarConfidantTask;
      activeGroup=null;
      tab='confidants';
      render();
      return;
    }

    if(b.dataset.calendarHangout){
      activeConfidant=b.dataset.calendarHangout;
      activeGroup=null;
      tab='confidants';
      render();
      return;
    }

    if(b.dataset.calendarGroupHangout){
      activeGroup=b.dataset.calendarGroupHangout;
      activeConfidant=null;
      tab='confidants';
      render();
      return;
    }

    if(b.dataset.calendarPlanTask){
      const mission=byId(state.missions,b.dataset.calendarPlanTask);
      if(mission){
        tab='missions';
        missionDetailsDialog(mission);
      }
      return;
    }

    if(b.dataset.calendarEvent){
      let list=b.dataset.calendarEvent==='Task'?state.tasks:state.missions;
      let a=byId(list,b.dataset.id);

      if(a){
        tab=b.dataset.calendarEvent==='Task'?'tasks':'missions';
        activityForm(b.dataset.calendarEvent,a);
      }
      return;
    }

    if(b.hasAttribute('data-add-calendar-tag')){
      calendarTagForm(null);
      return;
    }

    if(b.dataset.editCalendarTag){
      calendarTagForm(byId(state.calendarTags,b.dataset.editCalendarTag));
      return;
    }

    if(b.dataset.deleteCalendarTag){
      if(confirm('Delete this calendar tag?')){
        state.calendarTags=state.calendarTags.filter(t=>t.id!==b.dataset.deleteCalendarTag);
        save();render();
      }
      return;
    }
  });

  document.addEventListener('change',e=>{
    let x=e.target;

    if(x.dataset.togglePersonal){
      let c=byId(state.confidants,x.dataset.togglePersonal);
      let t=c?byId(c.tasks,x.dataset.id):null;

      if(t&&!t.isCompleted&&x.checked){
        x.checked=false;
        completePersonalTask(c,t);
      }else if(t&&t.isCompleted&&!x.checked){
        const points=Math.max(0,Number(t.pointsEarned??1));
        const xp=Math.max(0,Number(t.xpEarned??10));

        t.isCompleted=false;
        c.progressPoints=Math.max(0,Number(c.progressPoints||0)-points);
        state.xp=Math.max(0,Number(state.xp||0)-xp);

        delete t.pointsEarned;
        delete t.xpEarned;

        save();render();
      }
    }

    if(x.id==='restore-file'&&x.files?.[0]){
      restoreBackup(x.files[0]);
    }
  });

  async function exportBackup(){
    let password=prompt('Choose a password for this encrypted backup (at least 8 characters):');

    if(!password||password.length<8){
      alert('Use a password with at least 8 characters.');
      return;
    }

    try{
      let enc=new TextEncoder();
      let salt=crypto.getRandomValues(new Uint8Array(16));
      let iv=crypto.getRandomValues(new Uint8Array(12));
      let km=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);

      let key=await crypto.subtle.deriveKey(
        {name:'PBKDF2',salt,iterations:250000,hash:'SHA-256'},
        km,{name:'AES-GCM',length:256},false,['encrypt']
      );

      let cipher=await crypto.subtle.encrypt(
        {name:'AES-GCM',iv},
        key,
        enc.encode(JSON.stringify(state))
      );

      let b64=a=>btoa(String.fromCharCode(...a));
      let payload={
        format:'phantom-life-encrypted-v1',
        salt:b64(salt),
        iv:b64(iv),
        data:b64(new Uint8Array(cipher))
      };

      let blob=new Blob([JSON.stringify(payload)],{type:'application/json'});
      let url=URL.createObjectURL(blob);
      let a=document.createElement('a');

      a.href=url;
      a.download='phantom-life-backup.json';
      a.click();

      URL.revokeObjectURL(url);
    }catch(e){
      alert('Backup export failed: '+e.message);
    }
  }

  async function restoreBackup(file){
    let password=prompt('Enter the password used for this backup:');
    if(!password)return;

    try{
      let p=JSON.parse(await file.text());
      if(p.format!=='phantom-life-encrypted-v1')throw Error('Invalid backup');

      let fromB64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
      let enc=new TextEncoder();
      let km=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);

      let key=await crypto.subtle.deriveKey(
        {name:'PBKDF2',salt:fromB64(p.salt),iterations:250000,hash:'SHA-256'},
        km,{name:'AES-GCM',length:256},false,['decrypt']
      );

      let plain=await crypto.subtle.decrypt(
        {name:'AES-GCM',iv:fromB64(p.iv)},
        key,
        fromB64(p.data)
      );

      let restored=JSON.parse(new TextDecoder().decode(plain));

      if(!restored||!Array.isArray(restored.confidants)||!Array.isArray(restored.groups)){
        throw Error('Incomplete backup');
      }

      state={...fresh(),...restored};

      state.tasks=Array.isArray(state.tasks)?state.tasks:[];
      state.missions=Array.isArray(state.missions)?state.missions:[];
      state.calendarTags=Array.isArray(state.calendarTags)?state.calendarTags:[];
      state.confidants=Array.isArray(state.confidants)?state.confidants:[];
      state.groups=Array.isArray(state.groups)?state.groups:[];
      state.school=state.school&&typeof state.school==='object'?state.school:{schoolDays:[1,2,3,4,5],subjects:[],timetable:{}};
      state.school.schoolDays=Array.isArray(state.school.schoolDays)?state.school.schoolDays:[1,2,3,4,5];
      state.school.subjects=Array.isArray(state.school.subjects)?state.school.subjects:[];
      state.school.timetable=state.school.timetable&&typeof state.school.timetable==='object'?state.school.timetable:{};
      state.school.subjects=state.school.subjects.map(s=>({...s,id:s.id||uid(),name:String(s.name||'Subject'),teacher:String(s.teacher||''),homework:(Array.isArray(s.homework)?s.homework:[]).map(t=>normalizeSchoolTask(t,false)),exams:(Array.isArray(s.exams)?s.exams:[]).map(e=>({...e,id:e.id||uid()})),studyDays:(Array.isArray(s.studyDays)?s.studyDays:[]).map(t=>normalizeSchoolTask(t,true))}));

      state.tasks.forEach(a=>{
        if(a.recurrence==='Deadline')a.deadlineType=normalizeDeadlineType(a.deadlineType);
      });

      state.missions.forEach(a=>{
        if(!['','Deadline',undefined,null].includes(a.recurrence)){
          a.recurrence=a.dueDate?'Deadline':'';
          delete a.weekdays;
        }

        if(a.recurrence==='Deadline')a.deadlineType=normalizeDeadlineType(a.deadlineType);

        a.planTasks=(Array.isArray(a.planTasks)?a.planTasks:[])
          .map(t=>normalizePlanTask(t,a.recurrence==='Deadline'));
      });

      state.confidants.forEach(c=>{
        c.hangouts=Array.isArray(c.hangouts)?c.hangouts:[];
        c.tasks=Array.isArray(c.tasks)?c.tasks:[];

        c.hangouts.forEach(h=>{
          h.xpEarned=Math.max(0,Number(h.xpEarned||0));
          h.trainRewards=cleanTrainRewards(h.trainRewards);
          if(typeof h.dueDate!=='string')h.dueDate='';
        });
      });

      state.groups.forEach(g=>{
        g.hangouts=Array.isArray(g.hangouts)?g.hangouts:[];

        g.hangouts.forEach(h=>{
          h.xpEarned=Math.max(0,Number(h.xpEarned||0));
          h.trainRewards=cleanTrainRewards(h.trainRewards);
          if(typeof h.dueDate!=='string')h.dueDate='';
        });
      });

      state.stats=state.stats&&typeof state.stats==='object'?state.stats:{};

      STATS.forEach(s=>{
        let v=state.stats[s];
        state.stats[s]=v&&typeof v==='object'
          ?{level:Number(v.level||1),train:Number(v.train||0)}
          :{level:Number(v||1),train:0};
      });

      state.xp=Math.max(0,Number(state.xp||0));
      state.theme=THEMES[state.theme]?state.theme:'purple';

      save();

      activeConfidant=null;
      activeGroup=null;
      tab='home';
      calendarCursor=new Date();
      calendarSelectedDate=todayISO();

      alert('Backup restored.');
      applyTheme();
      render();
    }catch(e){
      alert('Could not restore backup. Check the password and file.');
    }
  }

  document.addEventListener('click',e=>{
    if(e.target.id==='export-backup')exportBackup();
  });

  applyTheme();
  render();

  if('serviceWorker'in navigator&&location.protocol.startsWith('http')){
    navigator.serviceWorker.register('./sw.js').catch(err=>console.warn('Service worker registration failed',err));
  }
})();
