import { supabase } from './lib/supabaseClient';

const fail = (error) => { if (error) throw new Error(error.message || 'Supabase request failed'); };
const unwrap = ({ data, error }) => { fail(error); return data; };
const mapCustomer = c => ({ id:c.id, customerName:c.customer_name, phone:c.phone, email:c.email, address:c.address, city:c.city, notes:c.notes, purchaseCount:c.purchase_count ?? 0, totalPurchases:Number(c.total_purchases ?? 0) });
const mapItem = i => ({ id:i.id, itemName:i.item_name, purity:i.purity, grossWeight:Number(i.gross_weight), netWeight:Number(i.net_weight), ratePerGram:Number(i.rate_per_gram), makingCharges:Number(i.making_charges), stoneCharges:Number(i.stone_charges), lineTotal:Number(i.line_total) });
const mapPayment = p => ({ id:p.id, paymentDate:p.payment_date, amount:Number(p.amount), paymentMode:p.payment_mode, reference:p.reference });
function mapInvoice(r, kind) {
  const customer = r.customer || {};
  return { id:r.id, invoiceNumber:r.invoice_number, purchaseDate:r.invoice_date, saleDate:r.invoice_date, metalType:r.metal_type, notes:r.notes, subtotal:Number(r.subtotal), discount:Number(r.discount), tax:Number(r.tax), grandTotal:Number(r.grand_total), amountPaid:Number(r.amount_paid), balanceDue:Number(r.balance_due), customer:{id:customer.id,customerName:customer.customer_name,phone:customer.phone,email:customer.email,address:customer.address,city:customer.city,notes:customer.notes}, customerName:customer.customer_name, customerPhone:customer.phone, items:(r.items||[]).map(mapItem), payments:(r.payments||[]).map(mapPayment) };
}
async function listInvoices(kind) {
  const table = kind === 'purchases' ? 'purchases' : 'sales';
  const dateCol = 'invoice_date';
  const rows = unwrap(await supabase.from(table).select(`id,invoice_number,${dateCol},metal_type,grand_total,amount_paid,balance_due,customer:customers(customer_name,phone)`).order(dateCol,{ascending:false}));
  return rows.map(r=>({id:r.id,invoiceNumber:r.invoice_number,purchaseDate:r.invoice_date,saleDate:r.invoice_date,metalType:r.metal_type,customerName:r.customer?.customer_name,customerPhone:r.customer?.phone,grandTotal:Number(r.grand_total),amountPaid:Number(r.amount_paid),balanceDue:Number(r.balance_due)}));
}
async function getInvoice(kind,id) {
  const table = kind === 'purchases' ? 'purchases' : 'sales';
  const itemTable = kind === 'purchases' ? 'purchase_items' : 'sale_items';
  const paymentTable = kind === 'purchases' ? 'purchase_payments' : 'sale_payments';
  const r = unwrap(await supabase.from(table).select(`*,customer:customers(*),items:${itemTable}(*),payments:${paymentTable}(*)`).eq('id',id).single());
  return mapInvoice(r,kind);
}
async function saveInvoice(kind,id,payload) {
  const table = kind === 'purchases' ? 'purchases' : 'sales';
  const itemTable = kind === 'purchases' ? 'purchase_items' : 'sale_items';
  const paymentTable = kind === 'purchases' ? 'purchase_payments' : 'sale_payments';
  const total = payload.items.reduce((s,i)=>s+Number(i.netWeight)*Number(i.ratePerGram)+Number(i.makingCharges||0)+Number(i.stoneCharges||0),0);
  const grand = Math.max(0,total-Number(payload.discount||0)+Number(payload.tax||0));
  const old = id ? await getInvoice(kind,id) : null;
  const payments = id ? (payload.payments||[]).map(p=>({id:p.id,amount:Number(p.amount),payment_mode:p.paymentMode,reference:p.reference||''})).concat((payload.newPayments||[]).map(p=>({amount:Number(p.amount),payment_mode:p.paymentMode,reference:p.reference||''}))) : (Number(payload.initialPayment?.amount||0)>0 ? [{amount:Number(payload.initialPayment.amount),payment_mode:payload.initialPayment.paymentMode||'Cash',reference:payload.initialPayment.reference||''}] : []);
  const paid = payments.reduce((s,p)=>s+Number(p.amount),0);
  if (paid > grand) throw new Error('Total payments cannot exceed the invoice total.');
  if (!payload.items?.length) throw new Error('Add at least one invoice item.');
  const record = { customer_id:Number(payload.customerId), invoice_date:payload.purchaseDate, metal_type:payload.metalType, notes:payload.notes||null, subtotal:total, discount:Number(payload.discount||0), tax:Number(payload.tax||0), grand_total:grand, amount_paid:paid, balance_due:grand-paid };
  let invoiceId=id;
  if(id) unwrap(await supabase.from(table).update(record).eq('id',id));
  else {
    record.invoice_number=`ZJ-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${crypto.randomUUID().slice(0,6).toUpperCase()}`;
    invoiceId=unwrap(await supabase.from(table).insert(record).select('id').single()).id;
  }
  if(id) {
    unwrap(await supabase.from(itemTable).delete().eq(kind==='purchases'?'purchase_id':'sale_id',id));
    const keep=(payload.payments||[]).map(p=>p.id);
    const oldIds=(old?.payments||[]).map(p=>p.id).filter(x=>!keep.includes(x));
    if(oldIds.length) unwrap(await supabase.from(paymentTable).delete().in('id',oldIds));
  }
  const fk=kind==='purchases'?'purchase_id':'sale_id';
  unwrap(await supabase.from(itemTable).insert(payload.items.map(i=>({[fk]:invoiceId,item_name:i.itemName,purity:i.purity||null,gross_weight:Number(i.grossWeight),net_weight:Number(i.netWeight),rate_per_gram:Number(i.ratePerGram),making_charges:Number(i.makingCharges||0),stone_charges:Number(i.stoneCharges||0),line_total:Number(i.netWeight)*Number(i.ratePerGram)+Number(i.makingCharges||0)+Number(i.stoneCharges||0)}))));
  for(const p of payload.payments||[]) unwrap(await supabase.from(paymentTable).update({amount:Number(p.amount),payment_mode:p.paymentMode,reference:p.reference||''}).eq('id',p.id));
  const newRows=payments.slice(id ? (payload.payments||[]).length : 0);
  if(newRows.length) unwrap(await supabase.from(paymentTable).insert(newRows.map(p=>({...p,[fk]:invoiceId}))));
  return {id:invoiceId};
}
export function getToken(){return localStorage.getItem('zj_supabase_authenticated');}
export function setToken(){localStorage.setItem('zj_supabase_authenticated','1');}
export function clearToken(){localStorage.removeItem('zj_supabase_authenticated'); supabase.auth.signOut();}
export async function api(path, options={}) {
  const method=(options.method||'GET').toUpperCase();
  const body=options.body?JSON.parse(options.body):{};
  if(path==='/api/auth/login'&&method==='POST') {
    const {data,error}=await supabase.auth.signInWithPassword({email:body.username,password:body.password});
    fail(error); return {token:data.session?.access_token,username:data.user?.email,displayName:data.user?.user_metadata?.display_name||data.user?.email};
  }
  if(path==='/api/dashboard') {
    const [customers,purchases,sales]=await Promise.all([
      supabase.from('customers').select('id',{count:'exact',head:true}),
      supabase.from('purchases').select('grand_total,balance_due'),
      supabase.from('sales').select('grand_total,balance_due,invoice_date')
    ]); fail(customers.error); fail(purchases.error); fail(sales.error);
    const p=purchases.data||[],s=sales.data||[],today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());
    return {customers:customers.count||0,purchases:p.length,salesCount:s.length,purchaseTotal:p.reduce((a,x)=>a+Number(x.grand_total),0),sales:s.reduce((a,x)=>a+Number(x.grand_total),0),outstanding:[...p,...s].reduce((a,x)=>a+Number(x.balance_due),0),todaySales:s.filter(x=>x.invoice_date===today).reduce((a,x)=>a+Number(x.grand_total),0)};
  }
  if(path==='/api/customers'&&method==='GET') {
    const rows=unwrap(await supabase.from('customers').select('*,purchases(grand_total)').order('id',{ascending:false}));
    return rows.map(c=>mapCustomer({...c,purchase_count:c.purchases?.length||0,total_purchases:(c.purchases||[]).reduce((a,p)=>a+Number(p.grand_total),0)}));
  }
  if(path==='/api/customers'&&method==='POST') return unwrap(await supabase.from('customers').insert({customer_name:body.customerName,phone:body.phone,email:body.email||null,address:body.address||null,city:body.city||null,notes:body.notes||null}).select('id').single());
  let m=path.match(/^\/api\/customers\/(\d+)$/);
  if(m){const id=Number(m[1]);if(method==='GET')return mapCustomer(unwrap(await supabase.from('customers').select('*').eq('id',id).single()));if(method==='PUT'){unwrap(await supabase.from('customers').update({customer_name:body.customerName,phone:body.phone,email:body.email||null,address:body.address||null,city:body.city||null,notes:body.notes||null}).eq('id',id));return null;}if(method==='DELETE'){const {count,error}=await supabase.from('customers').select('id',{count:'exact',head:true}).eq('id',id);fail(error);const c=unwrap(await supabase.from('customers').select('id').eq('id',id).single());const p=await supabase.from('purchases').select('id').eq('customer_id',id);const s=await supabase.from('sales').select('id').eq('customer_id',id);fail(p.error);fail(s.error);if(p.data.length||s.data.length)throw new Error('Customer has invoice history and cannot be deleted.');unwrap(await supabase.from('customers').delete().eq('id',id));return null;}}
  if(path==='/api/purchases'&&method==='GET')return listInvoices('purchases');
  if(path==='/api/sales'&&method==='GET')return listInvoices('sales');
  m=path.match(/^\/api\/(purchases|sales)(?:\/(\d+))?$/);
  if(m){const kind=m[1],id=m[2]?Number(m[2]):null;if(method==='GET'&&id)return getInvoice(kind,id);if(method==='POST')return saveInvoice(kind,null,body);if(method==='PUT'&&id)return saveInvoice(kind,id,body);if(method==='DELETE'&&id){const table=kind;unwrap(await supabase.from(table).delete().eq('id',id));return null;}}
  throw new Error(`Unsupported operation: ${method} ${path}`);
}
