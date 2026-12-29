import React from "react";
import "./InvoicePrint.css";
import zargarLogo from "../assets/zargar-logo.png";

const amount = (value) => new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2, maximumFractionDigits: 2
}).format(Number(value || 0));
const inr = (value) => `₹${amount(value)}`;
const number = (value) => Number(value || 0);
const grams = (value) => number(value).toFixed(3);

function amountInWordsIndian(value) {
  const n = Math.round(number(value));
  if (!n) return "Zero Rupees Only";
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = x => x < 20 ? ones[x] : `${tens[Math.floor(x / 10)]}${x % 10 ? " " + ones[x % 10] : ""}`;
  const three = x => `${x >= 100 ? ones[Math.floor(x / 100)] + " Hundred" : ""}${x % 100 ? (x >= 100 ? " " : "") + two(x % 100) : ""}`;
  let x=n; const parts=[];
  const crore=Math.floor(x/10000000); x%=10000000;
  const lakh=Math.floor(x/100000); x%=100000;
  const thousand=Math.floor(x/1000); x%=1000;
  if(crore) parts.push(`${three(crore)} Crore`);
  if(lakh) parts.push(`${three(lakh)} Lakh`);
  if(thousand) parts.push(`${three(thousand)} Thousand`);
  if(x) parts.push(three(x));
  return `${parts.join(" ")} Rupees Only`;
}

export default function InvoicePrint({ purchase, shop = {}, copyLabel = "ORIGINAL FOR RECIPIENT", documentType = "SALE", onBack }) {
  if (!purchase) return null;
  const customer = purchase.customer || purchase.Customer || {};
  const items = purchase.items || purchase.Items || [];
  // Older entries may have GrossWeight saved as zero while NetWeight is populated.
  // For display, never print a negative stone weight or a gross weight below net weight.
  const itemRows = items.map(item => {
    const net = number(item.netWeight ?? item.NetWeight);
    const storedGross = number(item.grossWeight ?? item.GrossWeight);
    const gross = Math.max(storedGross, net);
    return { ...item, _gross: gross, _net: net, _stone: Math.max(0, gross - net) };
  });
  const totalGross = itemRows.reduce((s,x)=>s+x._gross,0);
  const totalNet = itemRows.reduce((s,x)=>s+x._net,0);
  const totalStone = itemRows.reduce((s,x)=>s+x._stone,0);
  const subtotal = number(purchase.subtotal ?? purchase.Subtotal);
  const discount = number(purchase.discount ?? purchase.Discount);
  const tax = number(purchase.tax ?? purchase.Tax);
  const grandTotal = number(purchase.grandTotal ?? purchase.GrandTotal ?? Math.max(0,subtotal-discount+tax));
  const paid = number(purchase.amountPaid ?? purchase.AmountPaid);
  const balance = number(purchase.balanceDue ?? purchase.BalanceDue ?? Math.max(0,grandTotal-paid));
  const rawDate = purchase.purchaseDate || purchase.saleDate || purchase.PurchaseDate || purchase.SaleDate;
  const date = rawDate ? new Date(rawDate).toLocaleDateString("en-IN",{day:"2-digit",month:"2-digit",year:"numeric"}) : "";
  const customerName = customer.customerName || customer.CustomerName || "";
  const phone = customer.phone || customer.Phone || "";
  const address = [customer.address || customer.Address, customer.city || customer.City].filter(Boolean).join(", ");
  const place = customer.city || customer.City || "";
  const invoiceNo = purchase.invoiceNumber || purchase.InvoiceNumber || "";
  const payments = purchase.payments || purchase.Payments || [];
  const paymentMode = payments[0]?.paymentMode || payments[0]?.PaymentMode || "";
  const title = documentType === "PURCHASE" ? "PURCHASE INVOICE" : "RETAIL INVOICE";
  const rows = [...itemRows];
  while(rows.length < 5) rows.push(null);

  return <div className="invoice-screen">
    <div className="invoice-toolbar no-print">
      <span>Invoice preview · {invoiceNo}</span>
      <div>
        <button type="button" className="invoice-btn invoice-btn-light" onClick={onBack || (()=>window.history.back())}>Back</button>
        <button type="button" className="invoice-btn invoice-btn-gold" onClick={()=>window.print()}>Print invoice</button>
      </div>
    </div>

    <article className="jewellery-invoice" aria-label="Jewellery invoice">
      <header className="reference-brand">
        <div className="reference-logo"><img src={zargarLogo} alt="Zargar A Jabbar & Son's Jewellers"/></div>
        <div className="reference-shop">
          <h2>ZARGAR A JABBAR &amp; SON’S JEWELLERS</h2>
          <p>{shop.address || "Saraf Line, Near Choubara Road, Udgir, Dist. Latur, Maharashtra"}</p>
          <p>{shop.phone || "+91 80735-26361"}{shop.alternatePhone ? `, ${shop.alternatePhone}` : ", +91 88550-70239"}</p>
          {shop.gstin && <p>GSTIN: {shop.gstin}</p>}
        </div>
      </header>

      <h1 className="reference-invoice-title">{title}</h1>

      <section className="reference-meta">
        <div>
          <p><b>Invoice No.:</b><span>{invoiceNo}</span></p>
          <p><b>Date:</b><span>{date}</span></p>
          <p><b>Place of Supply:</b><span>{place}</span></p>
          <p><b>Payment Mode:</b><span>{paymentMode}</span></p>
        </div>
        <div>
          <p><b>Customer Name:</b><span>{customerName}</span></p>
          <p><b>Mobile No.:</b><span>{phone}</span></p>
          <p><b>Address:</b><span>{address}</span></p>
          <p><b>Customer Type:</b><span>Retail Consumer</span></p>
        </div>
      </section>

      <table className="reference-items">
        <colgroup>
          <col style={{width:"5%"}}/><col style={{width:"23%"}}/><col style={{width:"6%"}}/><col style={{width:"7%"}}/>
          <col style={{width:"8%"}}/><col style={{width:"8%"}}/><col style={{width:"8%"}}/><col style={{width:"9%"}}/>
          <col style={{width:"10%"}}/><col style={{width:"6%"}}/><col style={{width:"10%"}}/>
        </colgroup>
        <thead><tr><th>S.No.</th><th>Item / Description of Ornaments</th><th>HSN</th><th>Purity</th><th>Gross Wt (g)</th><th>Stone Wt (g)</th><th>Net Wt (g)</th><th>Rate / g (₹)</th><th>Making (₹)</th><th>Making %</th><th>Amount (₹)</th></tr></thead>
        <tbody>{rows.map((item,index)=>item ? <tr key={item.id || item.Id || index}>
          <td className="center">{index+1}</td><td className="reference-item-name">{item.itemName || item.ItemName || ""}</td><td className="center"></td><td className="center">{item.purity || item.Purity || ""}</td>
          <td>{grams(item._gross)}</td><td>{grams(item._stone)}</td><td>{grams(item._net)}</td>
          <td>{inr(item.ratePerGram ?? item.RatePerGram)}</td><td>{inr(item.makingCharges ?? item.MakingCharges)}</td><td className="center"></td><td className="reference-amount">{inr(item.lineTotal ?? item.LineTotal ?? (item._net * number(item.ratePerGram ?? item.RatePerGram) + number(item.makingCharges ?? item.MakingCharges) + number(item.stoneCharges ?? item.StoneCharges)))}</td>
        </tr> : <tr key={`blank-${index}`} className="reference-empty-row">{Array.from({length:11},(_,i)=><td key={i}>&nbsp;</td>)}</tr>)}</tbody>
        <tfoot><tr><td colSpan="4">TOTAL WEIGHT</td><td>{grams(totalGross)}</td><td>{grams(totalStone)}</td><td>{grams(totalNet)}</td><td colSpan="4"/></tr></tfoot>
      </table>

      <section className="reference-summary">
        <div className="reference-terms"><h3>TERMS &amp; CONDITIONS</h3>
          <ol><li>Verify item description, purity and weight at the time of purchase.</li><li>Please retain this invoice for your records.</li><li>Any correction must be authorized by the shop.</li><li>Subject to applicable local jurisdiction.</li></ol>
        </div>
        <div className="reference-totals">
          <p><span>Subtotal (₹)</span><b>{inr(subtotal)}</b></p>
          <p><span>Discount (₹)</span><b>{inr(discount)}</b></p>
          <p><span>Tax (₹)</span><b>{inr(tax)}</b></p>
          <p className="reference-net"><span>NET PAYABLE (INR)</span><b>{inr(grandTotal)}</b></p>
          <p><span>Amount Received (₹)</span><b>{inr(paid)}</b></p>
          <p className="reference-balance"><span>Balance Due (₹)</span><b>{inr(balance)}</b></p>
        </div>
      </section>

      <div className="reference-words"><b>Amount in Words:</b> {amountInWordsIndian(grandTotal)}</div>
      {purchase.notes && <div className="reference-notes"><b>Remarks:</b> {purchase.notes}</div>}
      <p className="reference-certification">Certified that the particulars given above are true and correct.</p>
      <div className="reference-authorized">For ZARGAR A JABBAR &amp; SON’S JEWELLERS</div>
      <section className="reference-signatures"><div><span/> <b>Customer’s Signature</b></div><div><span/><b>Authorized Signatory</b></div></section>
      <footer className="reference-footer"><b>Thank you for shopping with us.</b><span>{copyLabel}</span></footer>
    </article>
  </div>;
}
