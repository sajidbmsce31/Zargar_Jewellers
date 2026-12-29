// Example: add this route in your React app (React Router v6)
import { Routes, Route } from "react-router-dom";
import InvoicePrint from "./components/InvoicePrint";

<Routes>
  {/* Other application routes */}
  <Route
    path="/purchases/:id/invoice"
    element={
      <InvoicePrint
        purchase={selectedPurchase}
        shop={{
          address: "Sarafa Line, Near Choubara Road, Udgir, Dist. Latur, Maharashtra",
          phone: "+91 80735-26361",
          alternatePhone: "+91 88550-70239",
          gstin: "" // Enter the shop's actual GSTIN, if registered
        }}
      />
    }
  />
</Routes>

// Example purchase object (replace with the object returned by your API)
const selectedPurchase = {
  invoiceNumber: "ZAJS/2026-27/000001",
  purchaseDate: "2026-12-11",
  metalType: "Gold",
  subtotal: 119000,
  discount: 0,
  tax: 3570,
  grandTotal: 122570,
  amountPaid: 100000,
  balanceDue: 22570,
  customer: {
    fullName: "Sample Customer",
    phone: "9999999999",
    address: "Udgir, Maharashtra"
  },
  items: [{
    itemName: "Gold chain",
    purity: "22K",
    grossWeight: 12.5,
    netWeight: 12,
    ratePerGram: 7000,
    makingCharges: 5000,
    stoneCharges: 0,
    lineTotal: 89000
  }]
};
