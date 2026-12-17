const STORAGE_KEY = "moneymate_transactions_v1";
const expenseCategories = ["Food & Drinks","Transport","Shopping","Bills & Utilities","Education","Health","Entertainment","Other"];
const incomeCategories = ["Salary","Allowance","Freelance","Gift","Other income"];
const colors = ["#16a477","#526ee5","#f2b653","#e66b72","#9b78d0","#4ca8c7","#e58b4d","#8c9aaa"];
let transactions = loadTransactions();
let editingId = null;

const $ = id => document.getElementById(id);
const money = value => "LKR " + Number(value || 0).toLocaleString("en-LK",{minimumFractionDigits:2,maximumFractionDigits:2});
const dateToday = () => new Date().toISOString().slice(0,10);
const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function loadTransactions(){
  try { const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); return Array.isArray(saved) ? saved : []; }
  catch { return []; }
}
function saveTransactions(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions)); }
function selectedType(){ return document.querySelector('input[name="type"]:checked').value; }
function categoriesFor(type){ return type === "income" ? incomeCategories : expenseCategories; }
function fillCategories(){
  const type = selectedType();
  $("category").innerHTML = categoriesFor(type).map(c=>`<option value="${c}">${c}</option>`).join("");
}
function init(){
  $("todayLabel").textContent = new Date().toLocaleDateString("en-US",{weekday:"short",day:"numeric",month:"short",year:"numeric"});
  $("date").value = dateToday();
  fillCategories();
  $("categoryFilter").innerHTML = '<option value="all">All categories</option>' + [...expenseCategories,...incomeCategories].map(c=>`<option>${c}</option>`).join("");
  document.querySelectorAll('input[name="type"]').forEach(r=>r.addEventListener("change",fillCategories));
  $("transactionForm").addEventListener("submit",handleSubmit);
  $("addTopBtn").addEventListener("click",()=>{$("amount").focus();window.scrollTo({top:0,behavior:"smooth"});});
  $("cancelEditBtn").addEventListener("click",resetForm);
  ["searchInput","typeFilter","categoryFilter","monthFilter"].forEach(id=>$(id).addEventListener(id==="searchInput"?"input":"change",renderTransactions));
  $("clearFiltersBtn").addEventListener("click",()=>{["searchInput","monthFilter"].forEach(id=>$(id).value="");$("typeFilter").value="all";$("categoryFilter").value="all";renderTransactions();});
  $("exportBtn").addEventListener("click",exportCSV);
  renderAll();
}
function handleSubmit(event){
  event.preventDefault();
  const type = selectedType();
  const amount = Number($("amount").value);
  const description = $("description").value.trim();
  const date = $("date").value;
  const category = $("category").value;
  if(!Number.isFinite(amount)||amount<=0){showMessage("Please enter an amount greater than zero.",true);return;}
  if(!description||!date||!category){showMessage("Please complete all fields.",true);return;}
  if(editingId){
    const item=transactions.find(t=>t.id===editingId);
    if(item) Object.assign(item,{type,amount,description,date,category});
    showMessage("Transaction updated successfully.");
  } else {
    transactions.push({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),type,amount,description,date,category,createdAt:Date.now()});
    showMessage("Transaction saved successfully.");
  }
  saveTransactions(); resetForm(false); renderAll();
}
function showMessage(message,error=false){$("formMessage").textContent=message;$("formMessage").style.color=error?"#d65f68":"#16a477";}
function resetForm(clearMessage=true){
  editingId=null;$("transactionForm").reset();$("date").value=dateToday();
  document.querySelector('input[name="type"][value="expense"]').checked=true;
  fillCategories();$("submitBtn").textContent="＋ Save transaction";$("cancelEditBtn").hidden=true;
  if(clearMessage)showMessage("");
}
function totals(){
  const income=transactions.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0);
  const expenses=transactions.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0);
  const month=dateToday().slice(0,7);
  const monthSpent=transactions.filter(t=>t.type==="expense"&&t.date.startsWith(month)).reduce((s,t)=>s+t.amount,0);
  return {income,expenses,balance:income-expenses,monthSpent};
}
function renderSummary(){
  const t=totals();
  $("balanceValue").textContent=money(t.balance);$("incomeValue").textContent=money(t.income);
  $("expenseValue").textContent=money(t.expenses);$("monthValue").textContent=money(t.monthSpent);
  $("monthNote").textContent=new Date().toLocaleDateString("en-US",{month:"long",year:"numeric"});
}
function renderBreakdown(){
  const expenses=transactions.filter(t=>t.type==="expense");
  const total=expenses.reduce((s,t)=>s+t.amount,0);
  const sums={};expenses.forEach(t=>sums[t.category]=(sums[t.category]||0)+t.amount);
  const entries=Object.entries(sums).sort((a,b)=>b[1]-a[1]);
  $("donutTotal").textContent=money(total).replace("LKR ","");
  if(!total){$("donut").style.background="conic-gradient(#edf0f4 0 100%)";$("categoryLegend").innerHTML='<p class="empty-small">Add expenses to see your categories.</p>';return;}
  let cursor=0;const segments=entries.map(([name,value],i)=>{const start=cursor;cursor+=value/total*100;return `${colors[i%colors.length]} ${start}% ${cursor}%`;});
  $("donut").style.background=`conic-gradient(${segments.join(",")})`;
  $("categoryLegend").innerHTML=entries.map(([name,value],i)=>`<div class="legend-item"><span class="legend-dot" style="background:${colors[i%colors.length]}"></span><span>${escapeHTML(name)}</span><strong>${(value/total*100).toFixed(1)}%</strong></div>`).join("");
}
function renderTransactions(){
  const search=$("searchInput").value.trim().toLowerCase(),type=$("typeFilter").value,category=$("categoryFilter").value,month=$("monthFilter").value;
  const filtered=transactions.filter(t=>(!search||t.description.toLowerCase().includes(search))&&(type==="all"||t.type===type)&&(category==="all"||t.category===category)&&(!month||t.date.startsWith(month))).sort((a,b)=>b.date.localeCompare(a.date)||(b.createdAt||0)-(a.createdAt||0));
  $("transactionList").innerHTML=filtered.map(t=>`<tr>
    <td class="description-cell">${escapeHTML(t.description)}</td><td><span class="category-tag">${escapeHTML(t.category)}</span></td>
    <td>${new Date(t.date+"T00:00:00").toLocaleDateString("en-US",{day:"2-digit",month:"short",year:"numeric"})}</td>
    <td><span class="type-tag ${t.type}">${t.type==="income"?"Income":"Expense"}</span></td>
    <td class="align-right amount ${t.type}">${t.type==="income"?"+":"−"} ${money(t.amount)}</td>
    <td class="actions"><button class="icon-btn" title="Edit" aria-label="Edit transaction" data-edit="${t.id}">✎</button><button class="icon-btn" title="Delete" aria-label="Delete transaction" data-delete="${t.id}">⌫</button></td>
  </tr>`).join("");
  $("emptyState").classList.toggle("show",filtered.length===0);
  $("resultCount").textContent=`${filtered.length} transaction${filtered.length===1?"":"s"}`;
  document.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>editTransaction(b.dataset.edit)));
  document.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>deleteTransaction(b.dataset.delete)));
}
function editTransaction(id){
  const t=transactions.find(x=>x.id===id);if(!t)return;
  editingId=id;document.querySelector(`input[name="type"][value="${t.type}"]`).checked=true;fillCategories();
  $("amount").value=t.amount;$("category").value=t.category;$("date").value=t.date;$("description").value=t.description;
  $("submitBtn").textContent="Save changes";$("cancelEditBtn").hidden=false;showMessage("Editing selected transaction.");
  window.scrollTo({top:0,behavior:"smooth"});$("amount").focus();
}
function deleteTransaction(id){
  const t=transactions.find(x=>x.id===id);if(!t)return;
  if(!confirm(`Delete "${t.description}"? This cannot be undone.`))return;
  transactions=transactions.filter(x=>x.id!==id);saveTransactions();renderAll();
}
function exportCSV(){
  if(!transactions.length){alert("There are no transactions to export yet.");return;}
  const rows=[["Description","Category","Date","Type","Amount (LKR)"],...transactions.map(t=>[t.description,t.category,t.date,t.type,t.amount])];
  const csv=rows.map(row=>row.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\r\n");
  const blob=new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8;"}),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="mymoney-transactions.csv";a.click();URL.revokeObjectURL(url);
}
function renderAll(){renderSummary();renderBreakdown();renderTransactions();}
init();