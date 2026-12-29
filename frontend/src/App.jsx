import React, { useEffect, useMemo, useState } from "react";
import { api, clearToken, getToken, setToken } from "./api";
import InvoicePrint from "./components/InvoicePrint";
import headerLogo from "./assets/zargar-header-logo-4k.jpg";

const money = (n) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2
}).format(Number(n || 0));

export default function App() {
  const [authenticated, setAuthenticated] = useState(Boolean(getToken()));
  const [username, setUsername] = useState("");
  const [page, setPage] = useState("dashboard");
  const [dashboard, setDashboard] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [sales, setSales] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [activeInvoice, setActiveInvoice] = useState(null);

  async function login(credentials) {
    setBusy(true); setError("");
    try {
      const result = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(credentials)
      });
      setToken(result.token);
      setUsername(result.displayName || result.username);
      setAuthenticated(true);
      setPage("dashboard");
    } catch (e) {
      setError(e.message);
      throw e;
    } finally { setBusy(false); }
  }

  function logout() {
    setActiveInvoice(null);
    clearToken(); setAuthenticated(false); setDashboard(null);
    setCustomers([]); setPurchases([]); setSales([]); setUsername("");
  }

  useEffect(() => {
    const handler = () => logout();
    window.addEventListener("zj:unauthorized", handler);
    return () => window.removeEventListener("zj:unauthorized", handler);
  }, []);

  async function loadData() {
    setBusy(true); setError("");
    try {
      // Always refresh dashboard totals after customer, invoice or payment changes.
      const dashboardRequest = api("/api/dashboard");
      if (page === "dashboard") {
        setDashboard(await dashboardRequest);
      } else if (page === "customers") {
        const [dashboardRows, customerRows] = await Promise.all([
          dashboardRequest, api("/api/customers")
        ]);
        setDashboard(dashboardRows);
        setCustomers(customerRows);
      } else if (page === "purchases" || page === "sales") {
        const [dashboardRows, purchaseRows, saleRows, customerRows] = await Promise.all([
          dashboardRequest, api("/api/purchases"), api("/api/sales"), api("/api/customers")
        ]);
        setDashboard(dashboardRows);
        setPurchases(purchaseRows); setSales(saleRows); setCustomers(customerRows);
      }
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  useEffect(() => { if (authenticated) loadData(); }, [authenticated, page]);

  async function openInvoice(kind, id) {
    setBusy(true); setError("");
    try {
      const record = await api(`/api/${kind}/${id}`);
      setActiveInvoice({ record, kind });
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  if (authenticated && activeInvoice) {
    return <InvoicePrint
      purchase={activeInvoice.record}
      documentType={activeInvoice.kind === "purchases" ? "PURCHASE" : "SALE"}
      onBack={() => setActiveInvoice(null)}
    />;
  }


  if (!authenticated) {
    return <Login onLogin={login} busy={busy} error={error} />;
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-small">
          <img className="header-logo" src={headerLogo} alt="Zargar A Jabbar & Son's Jewellers logo" />
          <div className="brand-copy"><strong>Zargar A Jabbar &amp; Son&apos;s Jewellers</strong><small>SARAFA LINE, UDGIR · SINCE 1980</small></div>
        </div>
        <div className="user-area"><span>{username}</span><button className="btn btn-outline" onClick={logout}>Logout</button></div>
      </header>
      <div className="layout">
        <aside className="sidebar">
          <button className={page==="dashboard"?"selected":""} onClick={()=>setPage("dashboard")}>▦ Dashboard</button>
          <button className={page==="customers"?"selected":""} onClick={()=>setPage("customers")}>♙ Customers</button>
          <button className={page==="purchases"?"selected":""} onClick={()=>setPage("purchases")}>◇ Customer Purchase</button>
          <button className={page==="sales"?"selected":""} onClick={()=>setPage("sales")}>◆ Customer Sell</button>
        </aside>
        <main className="main-content">
          {error && <div className="alert">{error}</div>}
          {busy && <div className="loading">Loading…</div>}
          {page==="dashboard" && <Dashboard data={dashboard} />}
          {page==="customers" && <Customers customers={customers} refresh={loadData} />}
          {page==="purchases" && <Purchases purchases={purchases} customers={customers} refresh={loadData} onPrint={(id)=>openInvoice("purchases",id)} />}
          {page==="sales" && <Sales sales={sales} customers={customers} refresh={loadData} onPrint={(id)=>openInvoice("sales",id)} />}
        </main>
      </div>
    </div>
  );
}

function Login({ onLogin, busy, error }) {
  const [username,setUsername]=useState("");
  const [password,setPassword]=useState("");
  const [remember,setRemember]=useState(false);
  const [show,setShow]=useState(false);
  const [forgot,setForgot]=useState(false);

  useEffect(()=>{
    const saved=localStorage.getItem("zj_remembered_username");
    if(saved){setUsername(saved);setRemember(true);}
  },[]);

  async function submit(e){
    e.preventDefault();
    if(remember) localStorage.setItem("zj_remembered_username",username.trim());
    else localStorage.removeItem("zj_remembered_username");
    try{await onLogin({username:username.trim(),password,rememberMe:remember});}
    catch{}
  }

  return <main className="login-page">
    <section className="login-art">
      <form className="login-form" onSubmit={submit}>
        <label className="sr-only" htmlFor="username">Username</label>
        <input id="username" className="login-input username" autoComplete="email" type="email"
          value={username} onChange={e=>setUsername(e.target.value)} required />
        <label className="sr-only" htmlFor="password">Password</label>
        <input id="password" className="login-input password" type={show?"text":"password"}
          autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required />
        <button className="eye-hit" type="button" onClick={()=>setShow(v=>!v)}
          aria-label={show?"Hide password":"Show password"} title={show?"Hide password":"Show password"} />
        <label className="remember-hit" title="Remember me">
          <input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)} />
        </label>
        <button className="forgot-hit" type="button" onClick={()=>setForgot(true)} aria-label="Forgot password?" />
        <button className="signin-hit" type="submit" disabled={busy} aria-label="Sign in" />
        {(error || forgot) && <div className="login-status">{error || "Please contact your shop administrator to reset your password."}</div>}
        {busy && <div className="login-status">Signing in…</div>}
      </form>
    </section>
  </main>;
}

function Dashboard({data}) {
  const cards=[
    ["Total Customers",data?.customers??"—"],
    ["Purchase Invoices",data?.purchases??"—"],
    ["Sale Invoices",data?.salesCount??"—"],
    ["Total Sales",money(data?.sales)],
    ["Outstanding",money(data?.outstanding)]
  ];
  return <><PageTitle title="Dashboard" subtitle="Shop overview" />
    <div className="stats">{cards.map(([label,value])=><div className="stat" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    <div className="panel"><h3>Today's Sales</h3><div className="big-number">{money(data?.todaySales)}</div></div>
  </>;
}

function PageTitle({title,subtitle,children}) {
  return <div className="page-title"><div><h1>{title}</h1><p>{subtitle}</p></div>{children}</div>;
}

function Customers({customers,refresh}) {
  const [search,setSearch]=useState("");
  const [showForm,setShowForm]=useState(false);
  const [editingId,setEditingId]=useState(null);
  const empty={customerName:"",phone:"",email:"",address:"",city:"",notes:""};
  const [form,setForm]=useState(empty);
  const filtered=useMemo(()=>customers.filter(c=>`${c.customerName} ${c.phone} ${c.city||""}`.toLowerCase().includes(search.toLowerCase())),[customers,search]);
  async function save(e){e.preventDefault();try{await api(editingId?`/api/customers/${editingId}`:"/api/customers",{method:editingId?"PUT":"POST",body:JSON.stringify(form)});setForm(empty);setEditingId(null);setShowForm(false);await refresh();}catch(err){alert(err.message);}}
  async function edit(id){try{const c=await api(`/api/customers/${id}`);setForm({customerName:c.customerName||"",phone:c.phone||"",email:c.email||"",address:c.address||"",city:c.city||"",notes:c.notes||""});setEditingId(id);setShowForm(true);}catch(err){alert(err.message);}}
  async function remove(id){if(!window.confirm("Delete this customer? Customers with purchase or sales history cannot be deleted."))return;try{await api(`/api/customers/${id}`,{method:"DELETE"});await refresh();}catch(err){alert(err.message);}}
  function close(){setShowForm(false);setEditingId(null);setForm(empty);}
  return <>
    <PageTitle title="Customers" subtitle="Customer records and contact details"><button className="btn" onClick={()=>showForm?close():setShowForm(true)}>{showForm?"Close":"+ Add Customer"}</button></PageTitle>
    {showForm&&<form className="panel form-grid" onSubmit={save}>
      <Field label="Customer Name" required value={form.customerName} onChange={v=>setForm({...form,customerName:v})}/><Field label="Phone Number" required value={form.phone} onChange={v=>setForm({...form,phone:v})}/><Field label="Email" value={form.email} onChange={v=>setForm({...form,email:v})}/><Field label="City" value={form.city} onChange={v=>setForm({...form,city:v})}/><Field label="Address" value={form.address} onChange={v=>setForm({...form,address:v})}/><Field label="Notes" value={form.notes} onChange={v=>setForm({...form,notes:v})}/>
      <button className="btn form-submit">{editingId?"Update Customer":"Save Customer"}</button>
    </form>}
    <div className="panel"><input className="search" placeholder="Search customer name, phone or city" value={search} onChange={e=>setSearch(e.target.value)}/>
      <div className="table-wrap"><table><thead><tr><th>Customer</th><th>Phone</th><th>City</th><th>Invoices</th><th>Purchase Total</th><th>Actions</th></tr></thead><tbody>
        {filtered.map(c=><tr key={c.id}><td>{c.customerName}</td><td>{c.phone}</td><td>{c.city||"—"}</td><td>{c.purchaseCount}</td><td>{money(c.totalPurchases)}</td><td className="row-actions"><button className="btn btn-outline" type="button" onClick={()=>edit(c.id)}>Edit</button><button className="btn btn-outline" type="button" onClick={()=>remove(c.id)}>Delete</button></td></tr>)}
        {!filtered.length&&<tr><td colSpan="6" className="empty">No customers found.</td></tr>}
      </tbody></table></div>
    </div>
  </>;
}

function Field({label,value,onChange,required=false,type="text"}) {
  return <label className="form-field"><span>{label}</span><input type={type} required={required} value={value} onChange={e=>onChange(e.target.value)}/></label>;
}

function formatInvoiceDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.getFullYear() <= 1) return "Date not set";
  return new Intl.DateTimeFormat("en-IN", { day:"2-digit", month:"2-digit", year:"numeric" }).format(date);
}
function emptyItem() {
  return { itemName:"", purity:"22K", grossWeight:"", netWeight:"", ratePerGram:"", makingCharges:"0", stoneCharges:"0" };
}
function calculateItems(items) {
  return items.reduce((sum,item)=>sum+Number(item.netWeight||0)*Number(item.ratePerGram||0)+Number(item.makingCharges||0)+Number(item.stoneCharges||0),0);
}
function ItemRows({items,setItems}) {
  function update(index,key,value){setItems(current=>current.map((item,i)=>i===index?{...item,[key]:value}:item));}
  return <div className="multi-item-editor">
    <div className="multi-item-heading"><strong>Invoice items</strong><span>{items.length} item(s)</span></div>
    {items.map((item,index)=><section className="multi-item-card" key={index}>
      <div className="multi-item-card-title"><strong>Item {index+1}</strong>{items.length>1&&<button type="button" className="btn btn-outline remove-item" onClick={()=>setItems(current=>current.filter((_,i)=>i!==index))}>Remove</button>}</div>
      <div className="form-grid item-fields">
        <Field label="Item Name" required value={item.itemName} onChange={v=>update(index,"itemName",v)}/>
        <Field label="Purity" value={item.purity} onChange={v=>update(index,"purity",v)}/>
        <Field label="Gross Weight (g)" type="number" required value={item.grossWeight} onChange={v=>update(index,"grossWeight",v)}/>
        <Field label="Net Weight (g)" type="number" required value={item.netWeight} onChange={v=>update(index,"netWeight",v)}/>
        <Field label="Rate / gram (₹)" type="number" required value={item.ratePerGram} onChange={v=>update(index,"ratePerGram",v)}/>
        <Field label="Making Charges (₹)" type="number" value={item.makingCharges} onChange={v=>update(index,"makingCharges",v)}/>
        <Field label="Stone Charges (₹)" type="number" value={item.stoneCharges} onChange={v=>update(index,"stoneCharges",v)}/>
        <div className="item-line-total"><span>Item total</span><strong>{money(Number(item.netWeight||0)*Number(item.ratePerGram||0)+Number(item.makingCharges||0)+Number(item.stoneCharges||0))}</strong></div>
      </div>
    </section>)}
    <button type="button" className="btn btn-outline add-item" onClick={()=>setItems(current=>[...current,emptyItem()])}>+ Add another item</button>
  </div>;
}
function Purchases({purchases,customers,refresh,onPrint}) {
  const [showForm,setShowForm]=useState(false),[editingId,setEditingId]=useState(null),[items,setItems]=useState([emptyItem()]);
  const [existingPayments,setExistingPayments]=useState([]);
  const [newPayments,setNewPayments]=useState([]);
  const blank=()=>({customerId:"",purchaseDate:new Date().toISOString().slice(0,10),metalType:"Gold",discount:"0",tax:"0",initialAmount:"0",paymentMode:"Cash",notes:""});
  const [form,setForm]=useState(blank());
  const subtotal=calculateItems(items),grandTotal=Math.max(0,subtotal-Number(form.discount||0)+Number(form.tax||0));
  async function save(e){e.preventDefault();const payload={customerId:Number(form.customerId),purchaseDate:form.purchaseDate,metalType:form.metalType,notes:form.notes,items:items.map(i=>({...i,grossWeight:Number(i.grossWeight),netWeight:Number(i.netWeight),ratePerGram:Number(i.ratePerGram),makingCharges:Number(i.makingCharges||0),stoneCharges:Number(i.stoneCharges||0)})),discount:Number(form.discount),tax:Number(form.tax),initialPayment:{amount:Number(form.initialAmount),paymentMode:form.paymentMode,reference:""},
      payments:existingPayments.map(p=>({id:Number(p.id),amount:Number(p.amount),paymentMode:p.paymentMode,reference:p.reference||""})),
      newPayments:newPayments.filter(p=>Number(p.amount)>0).map(p=>({amount:Number(p.amount),paymentMode:p.paymentMode,reference:p.reference||""}))};try{await api(editingId?`/api/purchases/${editingId}`:"/api/purchases",{method:editingId?"PUT":"POST",body:JSON.stringify(payload)});setShowForm(false);setEditingId(null);setItems([emptyItem()]);setForm(blank());setExistingPayments([]);setNewPayments([]);await refresh();}catch(err){alert(err.message);}}
  async function edit(id){try{const p=await api(`/api/purchases/${id}`);setForm({customerId:String(p.customer.id),purchaseDate:(p.purchaseDate||"").slice(0,10),metalType:p.metalType,discount:String(p.discount),tax:String(p.tax),initialAmount:"0",paymentMode:"Cash",notes:p.notes||""});setItems(p.items.map(i=>({itemName:i.itemName,purity:i.purity||"",grossWeight:String(i.grossWeight),netWeight:String(i.netWeight),ratePerGram:String(i.ratePerGram),makingCharges:String(i.makingCharges),stoneCharges:String(i.stoneCharges)})));
      setExistingPayments((p.payments||[]).map(x=>({id:x.id,amount:String(x.amount),paymentMode:x.paymentMode||"Cash",reference:x.reference||""})));
      setNewPayments([]);setEditingId(id);setShowForm(true);}catch(err){alert(err.message);}}
  async function remove(id){if(!window.confirm("Delete this purchase invoice and its payment history? This cannot be undone."))return;try{await api(`/api/purchases/${id}`,{method:"DELETE"});await refresh();}catch(err){alert(err.message);}}
  function close(){setShowForm(false);setEditingId(null);setItems([emptyItem()]);setForm(blank());setExistingPayments([]);setNewPayments([]);}
  return <>
    <PageTitle title="Purchases" subtitle="Gold and Silver invoices"><button className="btn" onClick={()=>showForm?close():setShowForm(true)}>{showForm?"Close":"+ New Purchase"}</button></PageTitle>
    {showForm&&<form className="panel form-grid" onSubmit={save}>
      <label className="form-field"><span>Customer</span><select required value={form.customerId} onChange={e=>setForm({...form,customerId:e.target.value})}><option value="">Select customer</option>{customers.map(c=><option value={c.id} key={c.id}>{c.customerName} — {c.phone}</option>)}</select></label>
      <label className="form-field"><span>Date</span><input type="date" required value={form.purchaseDate} onChange={e=>setForm({...form,purchaseDate:e.target.value})}/></label>
      <label className="form-field"><span>Metal</span><select value={form.metalType} onChange={e=>setForm({...form,metalType:e.target.value})}><option>Gold</option><option>Silver</option></select></label>
      <ItemRows items={items} setItems={setItems}/><Field label="Discount (₹)" type="number" value={form.discount} onChange={v=>setForm({...form,discount:v})}/><Field label="Tax (₹)" type="number" value={form.tax} onChange={v=>setForm({...form,tax:v})}/>
      {!editingId&&<><Field label="Initial Payment (₹)" type="number" value={form.initialAmount} onChange={v=>setForm({...form,initialAmount:v})}/>
      <label className="form-field"><span>Payment Mode</span><select value={form.paymentMode} onChange={e=>setForm({...form,paymentMode:e.target.value})}><option>Cash</option><option>UPI</option><option>Card</option><option>Bank Transfer</option><option>Credit</option></select></label></>}
      {editingId&&<div className="payment-editor">
        <h3>Existing Payments</h3>
        {existingPayments.length===0&&<p className="muted">No payments recorded for this invoice.</p>}
        {existingPayments.map((p,index)=><div className="payment-edit-row" key={p.id}>
          <Field label={`Payment ${index+1} (₹)`} type="number" value={p.amount} onChange={v=>setExistingPayments(rows=>rows.map(x=>x.id===p.id?{...x,amount:v}:x))}/>
          <label className="form-field"><span>Payment Mode</span><select value={p.paymentMode} onChange={e=>setExistingPayments(rows=>rows.map(x=>x.id===p.id?{...x,paymentMode:e.target.value}:x))}><option>Cash</option><option>UPI</option><option>Card</option><option>Bank Transfer</option><option>Credit</option></select></label>
          <Field label="Reference" value={p.reference} onChange={v=>setExistingPayments(rows=>rows.map(x=>x.id===p.id?{...x,reference:v}:x))}/>
        </div>)}
        <h3>Additional Payments</h3>
        {newPayments.map((p,index)=><div className="payment-edit-row" key={index}>
          <Field label="New Payment (₹)" type="number" value={p.amount} onChange={v=>setNewPayments(rows=>rows.map((x,i)=>i===index?{...x,amount:v}:x))}/>
          <label className="form-field"><span>Payment Mode</span><select value={p.paymentMode} onChange={e=>setNewPayments(rows=>rows.map((x,i)=>i===index?{...x,paymentMode:e.target.value}:x))}><option>Cash</option><option>UPI</option><option>Card</option><option>Bank Transfer</option><option>Credit</option></select></label>
          <Field label="Reference" value={p.reference} onChange={v=>setNewPayments(rows=>rows.map((x,i)=>i===index?{...x,reference:v}:x))}/>
          <button type="button" className="btn btn-outline" onClick={()=>setNewPayments(rows=>rows.filter((_,i)=>i!==index))}>Remove</button>
        </div>)}
        <button type="button" className="btn btn-outline" onClick={()=>setNewPayments(rows=>[...rows,{amount:"",paymentMode:"Cash",reference:""}])}>+ Add Payment</button>
        <p className="muted">Paid after update: {money(existingPayments.reduce((sum,p)=>sum+Number(p.amount||0),0)+newPayments.reduce((sum,p)=>sum+Number(p.amount||0),0))} · Balance: {money(grandTotal-existingPayments.reduce((sum,p)=>sum+Number(p.amount||0),0)-newPayments.reduce((sum,p)=>sum+Number(p.amount||0),0))}</p>
      </div>}
      <Field label="Notes" value={form.notes} onChange={v=>setForm({...form,notes:v})}/>
      <div className="invoice-live-total"><span>Invoice total ({items.length} items)</span><strong>{money(grandTotal)}</strong></div><button className="btn form-submit">{editingId?"Update Purchase":"Save Purchase & Create Single Invoice"}</button>
    </form>}
    <div className="panel table-wrap"><table><thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Metal</th><th>Total</th><th>Paid</th><th>Balance</th><th>Print</th><th>Actions</th></tr></thead><tbody>
      {purchases.map(p=><tr key={p.id}><td>{p.invoiceNumber}</td><td>{formatInvoiceDate(p.purchaseDate)}</td><td>{p.customerName}</td><td><span className="metal">{p.metalType}</span></td><td>{money(p.grandTotal)}</td><td>{money(p.amountPaid)}</td><td>{money(p.balanceDue)}</td><td><button className="btn btn-outline" type="button" onClick={()=>onPrint(p.id)}>Print</button></td><td className="row-actions"><button className="btn btn-outline" type="button" onClick={()=>edit(p.id)}>Edit</button><button className="btn btn-outline" type="button" onClick={()=>remove(p.id)}>Delete</button></td></tr>)}
      {!purchases.length&&<tr><td colSpan="9" className="empty">No purchase records yet.</td></tr>}
    </tbody></table></div>
  </>;
}

function Sales({sales,customers,refresh,onPrint}) {
  const [showForm,setShowForm]=useState(false),[editingId,setEditingId]=useState(null),[items,setItems]=useState([emptyItem()]);
  const [existingPayments,setExistingPayments]=useState([]);
  const [newPayments,setNewPayments]=useState([]);
  const blank=()=>({customerId:"",saleDate:new Date().toISOString().slice(0,10),metalType:"Gold",discount:"0",tax:"0",initialAmount:"0",paymentMode:"Cash",notes:""});
  const [form,setForm]=useState(blank());
  const subtotal=calculateItems(items),grandTotal=Math.max(0,subtotal-Number(form.discount||0)+Number(form.tax||0));
  async function save(e){e.preventDefault();const payload={customerId:Number(form.customerId),purchaseDate:form.saleDate,metalType:form.metalType,notes:form.notes,items:items.map(i=>({...i,grossWeight:Number(i.grossWeight),netWeight:Number(i.netWeight),ratePerGram:Number(i.ratePerGram),makingCharges:Number(i.makingCharges||0),stoneCharges:Number(i.stoneCharges||0)})),discount:Number(form.discount),tax:Number(form.tax),initialPayment:{amount:Number(form.initialAmount),paymentMode:form.paymentMode,reference:""},
      payments:existingPayments.map(p=>({id:Number(p.id),amount:Number(p.amount),paymentMode:p.paymentMode,reference:p.reference||""})),
      newPayments:newPayments.filter(p=>Number(p.amount)>0).map(p=>({amount:Number(p.amount),paymentMode:p.paymentMode,reference:p.reference||""}))};try{await api(editingId?`/api/sales/${editingId}`:"/api/sales",{method:editingId?"PUT":"POST",body:JSON.stringify(payload)});setShowForm(false);setEditingId(null);setItems([emptyItem()]);setForm(blank());setExistingPayments([]);setNewPayments([]);await refresh();}catch(err){alert(err.message);}}
  async function edit(id){try{const p=await api(`/api/sales/${id}`);setForm({customerId:String(p.customer.id),saleDate:(p.saleDate||"").slice(0,10),metalType:p.metalType,discount:String(p.discount),tax:String(p.tax),initialAmount:"0",paymentMode:"Cash",notes:p.notes||""});setItems(p.items.map(i=>({itemName:i.itemName,purity:i.purity||"",grossWeight:String(i.grossWeight),netWeight:String(i.netWeight),ratePerGram:String(i.ratePerGram),makingCharges:String(i.makingCharges),stoneCharges:String(i.stoneCharges)})));
      setExistingPayments((p.payments||[]).map(x=>({id:x.id,amount:String(x.amount),paymentMode:x.paymentMode||"Cash",reference:x.reference||""})));
      setNewPayments([]);setEditingId(id);setShowForm(true);}catch(err){alert(err.message);}}
  async function remove(id){if(!window.confirm("Delete this sale invoice and its payment history? This cannot be undone."))return;try{await api(`/api/sales/${id}`,{method:"DELETE"});await refresh();}catch(err){alert(err.message);}}
  function close(){setShowForm(false);setEditingId(null);setItems([emptyItem()]);setForm(blank());setExistingPayments([]);setNewPayments([]);}
  return <>
    <PageTitle title="Customer Sell" subtitle="Gold and Silver sale invoices"><button className="btn" onClick={()=>showForm?close():setShowForm(true)}>{showForm?"Close":"+ New Sale"}</button></PageTitle>
    {showForm&&<form className="panel form-grid" onSubmit={save}>
      <label className="form-field"><span>Customer</span><select required value={form.customerId} onChange={e=>setForm({...form,customerId:e.target.value})}><option value="">Select customer</option>{customers.map(c=><option value={c.id} key={c.id}>{c.customerName} — {c.phone}</option>)}</select></label>
      <label className="form-field"><span>Date</span><input type="date" required value={form.saleDate} onChange={e=>setForm({...form,saleDate:e.target.value})}/></label>
      <label className="form-field"><span>Metal</span><select value={form.metalType} onChange={e=>setForm({...form,metalType:e.target.value})}><option>Gold</option><option>Silver</option></select></label>
      <ItemRows items={items} setItems={setItems}/><Field label="Discount (₹)" type="number" value={form.discount} onChange={v=>setForm({...form,discount:v})}/><Field label="Tax (₹)" type="number" value={form.tax} onChange={v=>setForm({...form,tax:v})}/>
      {!editingId&&<><Field label="Initial Payment (₹)" type="number" value={form.initialAmount} onChange={v=>setForm({...form,initialAmount:v})}/>
      <label className="form-field"><span>Payment Mode</span><select value={form.paymentMode} onChange={e=>setForm({...form,paymentMode:e.target.value})}><option>Cash</option><option>UPI</option><option>Card</option><option>Bank Transfer</option><option>Credit</option></select></label></>}
      {editingId&&<div className="payment-editor">
        <h3>Existing Payments</h3>
        {existingPayments.length===0&&<p className="muted">No payments recorded for this invoice.</p>}
        {existingPayments.map((p,index)=><div className="payment-edit-row" key={p.id}>
          <Field label={`Payment ${index+1} (₹)`} type="number" value={p.amount} onChange={v=>setExistingPayments(rows=>rows.map(x=>x.id===p.id?{...x,amount:v}:x))}/>
          <label className="form-field"><span>Payment Mode</span><select value={p.paymentMode} onChange={e=>setExistingPayments(rows=>rows.map(x=>x.id===p.id?{...x,paymentMode:e.target.value}:x))}><option>Cash</option><option>UPI</option><option>Card</option><option>Bank Transfer</option><option>Credit</option></select></label>
          <Field label="Reference" value={p.reference} onChange={v=>setExistingPayments(rows=>rows.map(x=>x.id===p.id?{...x,reference:v}:x))}/>
        </div>)}
        <h3>Additional Payments</h3>
        {newPayments.map((p,index)=><div className="payment-edit-row" key={index}>
          <Field label="New Payment (₹)" type="number" value={p.amount} onChange={v=>setNewPayments(rows=>rows.map((x,i)=>i===index?{...x,amount:v}:x))}/>
          <label className="form-field"><span>Payment Mode</span><select value={p.paymentMode} onChange={e=>setNewPayments(rows=>rows.map((x,i)=>i===index?{...x,paymentMode:e.target.value}:x))}><option>Cash</option><option>UPI</option><option>Card</option><option>Bank Transfer</option><option>Credit</option></select></label>
          <Field label="Reference" value={p.reference} onChange={v=>setNewPayments(rows=>rows.map((x,i)=>i===index?{...x,reference:v}:x))}/>
          <button type="button" className="btn btn-outline" onClick={()=>setNewPayments(rows=>rows.filter((_,i)=>i!==index))}>Remove</button>
        </div>)}
        <button type="button" className="btn btn-outline" onClick={()=>setNewPayments(rows=>[...rows,{amount:"",paymentMode:"Cash",reference:""}])}>+ Add Payment</button>
        <p className="muted">Paid after update: {money(existingPayments.reduce((sum,p)=>sum+Number(p.amount||0),0)+newPayments.reduce((sum,p)=>sum+Number(p.amount||0),0))} · Balance: {money(grandTotal-existingPayments.reduce((sum,p)=>sum+Number(p.amount||0),0)-newPayments.reduce((sum,p)=>sum+Number(p.amount||0),0))}</p>
      </div>}
      <Field label="Notes" value={form.notes} onChange={v=>setForm({...form,notes:v})}/>
      <div className="invoice-live-total"><span>Invoice total ({items.length} items)</span><strong>{money(grandTotal)}</strong></div><button className="btn form-submit">{editingId?"Update Sale":"Save Sale & Create Single Invoice"}</button>
    </form>}
    <div className="panel table-wrap"><table><thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Metal</th><th>Total</th><th>Paid</th><th>Balance</th><th>Print</th><th>Actions</th></tr></thead><tbody>
      {sales.map(p=><tr key={p.id}><td>{p.invoiceNumber}</td><td>{formatInvoiceDate(p.saleDate)}</td><td>{p.customerName}</td><td><span className="metal">{p.metalType}</span></td><td>{money(p.grandTotal)}</td><td>{money(p.amountPaid)}</td><td>{money(p.balanceDue)}</td><td><button className="btn btn-outline" type="button" onClick={()=>onPrint(p.id)}>Print</button></td><td className="row-actions"><button className="btn btn-outline" type="button" onClick={()=>edit(p.id)}>Edit</button><button className="btn btn-outline" type="button" onClick={()=>remove(p.id)}>Delete</button></td></tr>)}
      {!sales.length&&<tr><td colSpan="9" className="empty">No sale records yet.</td></tr>}
    </tbody></table></div>
  </>;
}

