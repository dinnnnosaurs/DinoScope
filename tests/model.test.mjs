import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, validateState, createBackup, parseBackup, filteredTasks, removeSamples, billDue, billPaid, financeSummary, taskProgressSummary, todayISO, validDate } from '../model.js';
const now=new Date('2026-12-08T12:00:00+07:00');
const initial=()=>createInitialState(now);

test('all seven tools survive backup export/import without lost fields',()=>{
  const s=initial();s.sessions.push({id:'session-one',date:'2026-12-08',minutes:25,taskId:s.tasks[0].id});
  assert.deepEqual(parseBackup(JSON.stringify(createBackup(s,now))),s);
});
test('invalid import cannot silently change statuses, money, IDs, or project references',()=>{
  for(const change of [s=>s.tasks[0].status='__proto__',s=>s.tasks[0].projectId='missing',s=>s.transactions[0].amount=-3,s=>s.bills[0].dueDay=32,s=>s.tasks[1].id=s.tasks[0].id,s=>s.classes[0].end='07:00',s=>s.shopping[0].checked='true',s=>s.tasks[0].due='2026-02-30']){
    const s=initial();change(s);assert.throws(()=>validateState(s));
  }
  assert.throws(()=>parseBackup(JSON.stringify(initial())));
  assert.throws(()=>parseBackup('{broken'));
});
test('money is grouped by month and payments use their actual transaction date',()=>{
  const s=initial();const summary=financeSummary(s,'2026-12');
  assert.equal(summary.income,2000000);assert.equal(summary.expense,30000);assert.equal(summary.balance,1970000);
  assert.equal(financeSummary(s,'2027-01').balance,0);
  const bill=s.bills[0];assert.equal(billPaid(s,bill.id,'2026-12'),false);
  s.transactions.push({id:'payment',title:'Sewa kos',amount:bill.amount,type:'expense',category:'Tagihan kos',date:'2026-12-08',billId:bill.id,period:'2027-01',sample:false});
  assert.equal(billPaid(s,bill.id,'2027-01'),true);assert.equal(billPaid(s,bill.id,'2026-12'),false);
  assert.equal(financeSummary(s,'2026-12').expense,880000);
  s.transactions=s.transactions.filter(t=>t.id!=='payment');assert.equal(billPaid(s,bill.id,'2027-01'),false);
});
test('month-end bills work in February, leap years, and December',()=>{
  const bill={dueDay:31};assert.equal(billDue(bill,'2026-02'),'2026-02-28');assert.equal(billDue(bill,'2028-02'),'2028-02-29');assert.equal(billDue(bill,'2026-12'),'2026-12-31');
  assert.equal(validDate('2026-02-29'),false);assert.equal(validDate('2028-02-29'),true);
});
test('today includes overdue unfinished work and excludes completed or undated work',()=>{
  const s=initial();s.tasks[0].due='2026-12-07';s.tasks[1].due='';
  const tasks=filteredTasks(s,{scope:'today'},'2026-12-08');
  assert(tasks.some(t=>t.id===s.tasks[0].id));assert(tasks.every(t=>t.status!=='done'&&t.due&&t.due<='2026-12-08'));
  assert(!tasks.some(t=>t.id===s.tasks[1].id));
});
test('search, project, status, and priority filters combine correctly',()=>{
  const s=initial();s.tasks[0].title='MAKALAH Akhir';
  const tasks=filteredTasks(s,{scope:'project:kuliah',query:'makalah akhir',status:'progress',priority:'high'});
  assert.equal(tasks.length,1);assert.equal(tasks[0].id,s.tasks[0].id);
  assert.equal(filteredTasks(s,{scope:'tasks',query:'no match'}).length,0);
});
test('clearing examples preserves edited data and projects used by personal tasks',()=>{
  const s=initial();s.tasks[0].sample=false;s.tasks[0].title='Tugas saya';s.bills[0].sample=false;
  removeSamples(s);
  assert.equal(s.tasks.length,1);assert.equal(s.projects.length,1);assert.equal(s.projects[0].id,'kuliah');
  assert.equal(s.bills.length,1);assert.equal(s.classes.length,0);assert.equal(s.monthlyBudget,0);
  assert.deepEqual(validateState(s),s);
  const changed=initial();changed.budgetIsSample=false;changed.monthlyBudget=1200000;removeSamples(changed);assert.equal(changed.monthlyBudget,1200000);
});
test('today uses local calendar components rather than a UTC-sliced date',()=>{
  const d=new Date(2026,0,1,0,1);assert.equal(todayISO(d),'2026-01-01');
});

test('monthly progress uses deadline month and counts only completed tasks in a stable total',()=>{
  const s=initial();
  s.tasks=s.tasks.slice(0,5);
  ['2026-12-01','2026-12-31','2027-01-01','','2025-12-31'].forEach((due,i)=>s.tasks[i].due=due);
  s.tasks[0].status='done';s.tasks[0].completedAt='2027-01-02T00:00:00Z';s.tasks[1].status='review';
  assert.deepEqual(taskProgressSummary(s,'2026-12'),{total:2,completed:1,remaining:1,percent:50,undated:1});
  s.tasks[1].status='done';assert.equal(taskProgressSummary(s,'2026-12').percent,100);
  s.tasks[0].status='progress';assert.equal(taskProgressSummary(s,'2026-12').percent,50);
  assert.equal(taskProgressSummary(s,'2027-01').total,1);
  assert.equal(taskProgressSummary(s,'2025-12').total,1);
  assert.equal(taskProgressSummary(s,'2026-01').percent,0);
  assert.throws(()=>taskProgressSummary(s,'2026-13'));
});

test('monthly progress respects projects and handles empty months and rounded percentages',()=>{
  const s=initial();s.tasks=s.tasks.slice(0,4);
  s.tasks.forEach((task,i)=>{task.due='2026-12-15';task.projectId=i===3?'kos':'kuliah';task.status=i===0?'done':'todo';});
  assert.deepEqual(taskProgressSummary(s,'2026-12','kuliah'),{total:3,completed:1,remaining:2,percent:33,undated:0});
  assert.deepEqual(taskProgressSummary(s,'2026-12','kos'),{total:1,completed:0,remaining:1,percent:0,undated:0});
  assert.deepEqual(taskProgressSummary(s,'2027-01','kuliah'),{total:0,completed:0,remaining:0,percent:0,undated:0});
});
