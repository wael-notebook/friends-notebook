// ضع بيانات مشروع Supabase في الملف config.js (راجع README_AR.md)
const CFG = window.APP_CONFIG || {};
const form = document.getElementById('registration-form');
const message = document.getElementById('form-message');
const submitBtn = document.getElementById('submit-btn');
const registerView = document.getElementById('register-view');
const adminView = document.getElementById('admin-view');
const loginForm = document.getElementById('login-form');
const dashboard = document.getElementById('dashboard');
let client = null, rows = [], channel = null;

function showMessage(el, text, error=false){el.textContent=text;el.classList.toggle('error',error)}
function initClient(){
  if(!CFG.url || !CFG.anonKey || !window.supabase){return null}
  return window.supabase.createClient(CFG.url, CFG.anonKey);
}
client = initClient();

document.getElementById('admin-open').onclick=()=>{registerView.classList.add('hidden');adminView.classList.remove('hidden')};
document.getElementById('back-btn').onclick=()=>{adminView.classList.add('hidden');registerView.classList.remove('hidden')};

form.addEventListener('submit', async e=>{
  e.preventDefault();
  if(!client){showMessage(message,'التطبيق يحتاج إلى إعداد قاعدة البيانات أولًا. راجع ملف التعليمات.',true);return}
  const fd=new FormData(form);
  const record={
    full_name:String(fd.get('full_name')).trim(),
    email:String(fd.get('email')).trim().toLowerCase(),
    age:Number(fd.get('age')),
    address:String(fd.get('address')).trim(),
    phone:String(fd.get('phone')).trim()
  };
  if(!record.full_name || !record.email || !record.address || !record.phone || !Number.isInteger(record.age) || record.age<1 || record.age>120){
    showMessage(message,'يرجى مراجعة جميع البيانات.',true);return;
  }
  submitBtn.disabled=true;submitBtn.textContent='جارٍ الإرسال...';
  const {error}=await client.from('friends').insert(record);
  submitBtn.disabled=false;submitBtn.textContent='إرسال البيانات';
  if(error){
    const duplicate=error.code==='23505';
    showMessage(message,duplicate?'هذا البريد الإلكتروني مسجل من قبل.':'تعذر إرسال البيانات. تأكد من الاتصال وحاول مرة أخرى.',true);
  }else{
    form.reset();showMessage(message,'تم إرسال بياناتك بنجاح. شكرًا لك!');
  }
});

loginForm.addEventListener('submit',async e=>{
  e.preventDefault();
  if(!client){showMessage(document.getElementById('login-message'),'إعداد قاعدة البيانات غير مكتمل. راجع ملف التعليمات.',true);return}
  const fd=new FormData(loginForm);
  const {error}=await client.auth.signInWithPassword({email:fd.get('email'),password:fd.get('password')});
  if(error){showMessage(document.getElementById('login-message'),'تعذر تسجيل الدخول. تحقق من الإيميل وكلمة السر.',true);return}
  loginForm.classList.add('hidden');dashboard.classList.remove('hidden');
  await loadRows();subscribe();
});

async function loadRows(){
  const {data,error}=await client.from('friends').select('id,full_name,email,age,address,phone,created_at').order('created_at',{ascending:false});
  if(error){showMessage(document.getElementById('admin-message'),'لا يمكن تحميل السجلات. تحقق من سياسات قاعدة البيانات.',true);return}
  rows=data||[];renderRows();
}
function renderRows(){
  const q=(document.getElementById('search').value||'').trim().toLowerCase();
  const filtered=rows.filter(r=>[r.full_name,r.email,r.phone,r.address].some(v=>String(v||'').toLowerCase().includes(q)));
  document.getElementById('count').textContent=rows.length;
  const tbody=document.getElementById('records');tbody.replaceChildren();
  filtered.forEach(r=>{
    const tr=document.createElement('tr');
    const vals=[r.full_name,r.email,r.age,r.address,r.phone,new Date(r.created_at).toLocaleString('ar-EG')];
    vals.forEach(v=>{const td=document.createElement('td');td.textContent=v??'';tr.appendChild(td)});
    tbody.appendChild(tr);
  });
  if(!filtered.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=6;td.textContent='لا توجد نتائج';tr.appendChild(td);tbody.appendChild(tr)}
}
function subscribe(){
  if(channel)client.removeChannel(channel);
  channel=client.channel('friends-live').on('postgres_changes',{event:'*',schema:'public',table:'friends'},()=>loadRows()).subscribe();
}
document.getElementById('search').addEventListener('input',renderRows);
document.getElementById('export-btn').onclick=()=>{
  const headers=['الاسم الثلاثي','البريد الإلكتروني','العمر','العنوان','رقم الهاتف','تاريخ التسجيل'];
  const lines=[headers,...rows.map(r=>[r.full_name,r.email,r.age,r.address,r.phone,new Date(r.created_at).toLocaleString('ar-EG')])];
  const csv='\uFEFF'+lines.map(line=>line.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='بيانات-الأصدقاء.csv';a.click();URL.revokeObjectURL(a.href);
};
document.getElementById('logout-btn').onclick=async()=>{
  await client.auth.signOut();if(channel)client.removeChannel(channel);channel=null;
  dashboard.classList.add('hidden');loginForm.classList.remove('hidden');loginForm.reset();
};
