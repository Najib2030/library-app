import {
  db,
  doc,
  collection,
  getDoc,
  getDocs,
  query,
  where,
  runTransaction,
  serverTimestamp,
} from "../firebase/config.js";

// ==========================================================
// CLIENT DEBT SETTLEMENT
// ==========================================================
export async function settleClientDebt({
  clientId,
  clientName,
  amount,
  direction,
  source,
  clientField,
  createdBy,
}) {
  if (!clientId) throw new Error("MISSING_CLIENT");
  if (!clientField) throw new Error("MISSING_CLIENT_FIELD");
  if (!(amount > 0)) throw new Error("INVALID_AMOUNT");

  const caisseRef = doc(db, "caisse", "main");
  const settingsRef = doc(db, "settings", "main");
  const clientRef = doc(db, "clients", clientId);

  const caisseTxRef = doc(collection(db, "caisseTransactions"));
  const reportRef = doc(collection(db, "reports"));
  const depenseRef =
    direction === "out" ? doc(collection(db, "depenses")) : null;

  const caisseReasonKey =
    source === "client_has_buyed"
      ? "caisse.reasons.clientHasBuyed"
      : "caisse.reasons.clientBuy";
  const depenseReasonKey = "depenses.reasons.clientBuy";

  const shouldCascadeToBills =
    direction === "in" && clientField === "jeLuiDois";

  // ── PRE-TRANSACTION: gather unpaid POS bill refs for this client ──
  // Firestore modular SDK's `tx.get(query)` is unreliable — we run the
  // `where` query outside with getDocs, then tx.get() each ref inside.
  let billRefs = [];
  if (shouldCascadeToBills) {
    const billsQuery = query(
      collection(db, "bills"),
      where("clientId", "==", clientId)
    );
    const billsSnap = await getDocs(billsQuery);
    billRefs = billsSnap.docs
      .filter((d) => {
        const data = d.data();
        return data.type === "pos_sale" && Number(data.rest) > 0;
      })
      .map((d) => ({
        ref: d.ref,
        createdAtMs: d.data().createdAt?.toMillis?.() || 0,
      }))
      .sort((a, b) => a.createdAtMs - b.createdAtMs) // FIFO
      .map((b) => b.ref);
  }

  await runTransaction(db, async (tx) => {
    // ── READS (all up front — Firestore transaction rule) ──
    const clientSnap = await tx.get(clientRef);
    if (!clientSnap.exists()) throw new Error("CLIENT_NOT_FOUND");

    const settingsSnap = await tx.get(settingsRef);
    const caisseSnap = await tx.get(caisseRef);

    // Read candidate bills inside the transaction (doc reads are safe)
    const billSnaps = await Promise.all(
      billRefs.map((ref) => tx.get(ref))
    );

    // Re-validate: keep only bills that still exist and still have rest > 0
    const unpaidBills = [];
    for (let i = 0; i < billSnaps.length; i++) {
      const snap = billSnaps[i];
      if (!snap.exists()) continue;
      const data = snap.data();
      if (data.type !== "pos_sale") continue;
      const rest = Number(data.rest) || 0;
      if (rest <= 0) continue;
      unpaidBills.push({
        ref: billRefs[i],
        rest,
        amountPaid: Number(data.amountPaid) || 0,
      });
    }

    // ── VALIDATE ──
    const currentDebt = Number(clientSnap.data()[clientField]) || 0;
    if (Math.abs(currentDebt - amount) > 0.001) {
      throw new Error("DEBT_CHANGED");
    }

    // ── COMPUTE ──
    const settingsData = settingsSnap.exists() ? settingsSnap.data() : {};
    const caisseData = caisseSnap.exists() ? caisseSnap.data() : {};
    const initialValue =
      caisseData.initialValue != null
        ? Number(caisseData.initialValue)
        : Number(settingsData.caisseInitial) || 0;
    const currentBalance =
      caisseData.balance != null ? Number(caisseData.balance) : initialValue;
    const newBalance =
      direction === "in" ? currentBalance + amount : currentBalance - amount;

    // ── WRITES ──
    tx.set(
      caisseRef,
      {
        balance: newBalance,
        initialValue,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(caisseTxRef, {
      date: serverTimestamp(),
      type: direction,
      amount,
      reasonKey: caisseReasonKey,
      reasonParams: { clientName },
      source,
      refId: clientId,
      balanceAfter: newBalance,
      createdBy,
    });

    tx.set(reportRef, {
      type: source,
      refId: clientId,
      clientId,
      clientName,
      amount,
      date: serverTimestamp(),
      createdBy,
    });

    if (depenseRef) {
      tx.set(depenseRef, {
        date: serverTimestamp(),
        reasonKey: depenseReasonKey,
        reasonParams: { clientName },
        amount,
        source,
        refId: clientId,
        createdBy,
      });
    }

    tx.update(clientRef, {
      [clientField]: 0,
      updatedAt: serverTimestamp(),
    });

    // ── CASCADE: apply payment FIFO to the client's unpaid POS bills ──
    if (shouldCascadeToBills && unpaidBills.length > 0) {
      let remaining = amount;
      for (const bill of unpaidBills) {
        if (remaining <= 0.001) break;
        const apply = Math.min(remaining, bill.rest);
        if (apply <= 0) continue;
        tx.update(bill.ref, {
          amountPaid: bill.amountPaid + apply,
          rest: bill.rest - apply,
        });
        remaining -= apply;
      }
    }
  });
}

// ==========================================================
// PURCHASE BILL VALIDATION (Buy page)
// ==========================================================
export async function validateBill({ items, amountPaid, createdBy }) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("EMPTY_BILL");
  }
  const paid = Number(amountPaid) || 0;
  if (paid < 0) throw new Error("INVALID_AMOUNT_PAID");

  const totalBeforeTax = items.reduce(
    (s, i) => s + Number(i.prixAchat) * Number(i.quantite),
    0
  );
  const totalAfterTax = items.reduce((s, i) => {
    const a = Number(i.prixAchat) * Number(i.quantite);
    return s + a + (a * (Number(i.tax) || 0)) / 100;
  }, 0);
  if (paid > totalAfterTax + 0.01) {
    throw new Error("INVALID_AMOUNT_PAID");
  }
  const rest = Math.max(0, totalAfterTax - paid);

  const caisseRef = doc(db, "caisse", "main");
  const settingsRef = doc(db, "settings", "main");
  const productsCounterRef = doc(db, "counters", "products");
  const billsCounterRef = doc(db, "counters", "bills");

  const billRef = doc(collection(db, "bills"));
  const caisseTxRef = doc(collection(db, "caisseTransactions"));
  const reportRef = doc(collection(db, "reports"));
  const depenseRef = paid > 0 ? doc(collection(db, "depenses")) : null;

  const existingItems = items.filter((i) => i.productId);
  const newItems = items.filter((i) => !i.productId);

  const existingProductRefs = existingItems.map((i) =>
    doc(db, "products", i.productId)
  );
  const newProductRefs = newItems.map(() => doc(collection(db, "products")));

  let resultBillSeq = 0;

  await runTransaction(db, async (tx) => {
    const settingsSnap = await tx.get(settingsRef);
    const caisseSnap = await tx.get(caisseRef);
    const productsCounterSnap = await tx.get(productsCounterRef);
    const billsCounterSnap = await tx.get(billsCounterRef);

    const existingProductSnaps = await Promise.all(
      existingProductRefs.map((r) => tx.get(r))
    );
    for (let i = 0; i < existingProductSnaps.length; i++) {
      if (!existingProductSnaps[i].exists()) {
        throw new Error("PRODUCT_MISSING");
      }
    }

    const settingsData = settingsSnap.exists() ? settingsSnap.data() : {};
    const caisseData = caisseSnap.exists() ? caisseSnap.data() : {};

    const productsCounterStart = productsCounterSnap.exists()
      ? Number(productsCounterSnap.data().value) || 0
      : 0;
    const billsCounterStart = billsCounterSnap.exists()
      ? Number(billsCounterSnap.data().value) || 0
      : 0;

    const billSeq = billsCounterStart + 1;
    resultBillSeq = billSeq;

    const initialValue =
      caisseData.initialValue != null
        ? Number(caisseData.initialValue)
        : Number(settingsData.caisseInitial) || 0;
    const currentBalance =
      caisseData.balance != null ? Number(caisseData.balance) : initialValue;
    const newBalance = currentBalance - paid;

    existingItems.forEach((item, idx) => {
      const snap = existingProductSnaps[idx];
      const currentQty = Number(snap.data().quantite) || 0;
      tx.update(existingProductRefs[idx], {
        quantite: currentQty + Number(item.quantite),
        updatedAt: serverTimestamp(),
      });
    });

    newItems.forEach((item, idx) => {
      tx.set(newProductRefs[idx], {
        seq: productsCounterStart + idx + 1,
        code: item.code,
        reference: item.reference || "",
        barcode: item.code + (item.reference ? `-${item.reference}` : ""),
        name: item.name,
        prixAchat: Number(item.prixAchat),
        prixVente: Number(item.prixVente),
        quantite: Number(item.quantite),
        quantiteAlerte: Number(item.quantiteAlerte),
        categorie: item.categorie || "",
        image: item.image || "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    tx.set(
      productsCounterRef,
      { value: productsCounterStart + newItems.length },
      { merge: true }
    );
    tx.set(billsCounterRef, { value: billSeq }, { merge: true });

    tx.set(billRef, {
      type: "purchase", // ← NEW explicit discriminator
      seq: billSeq,
      items: items.map((i) => ({
        productId: i.productId || null,
        code: i.code,
        name: i.name,
        prixAchat: Number(i.prixAchat),
        quantite: Number(i.quantite),
        tax: Number(i.tax) || 0,
        amount: Number(i.prixAchat) * Number(i.quantite),
        amountAfterTax:
          Number(i.prixAchat) *
          Number(i.quantite) *
          (1 + (Number(i.tax) || 0) / 100),
      })),
      totalBeforeTax,
      totalAfterTax,
      amountPaid: paid,
      rest,
      createdAt: serverTimestamp(),
      createdBy,
    });

    if (paid > 0) {
      tx.set(
        caisseRef,
        {
          balance: newBalance,
          initialValue,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      tx.set(caisseTxRef, {
        date: serverTimestamp(),
        type: "out",
        amount: paid,
        reasonKey: "caisse.reasons.bill",
        reasonParams: { billSeq },
        source: "bill",
        refId: billRef.id,
        balanceAfter: newBalance,
        createdBy,
      });

      tx.set(depenseRef, {
        date: serverTimestamp(),
        reasonKey: "depenses.reasons.bill",
        reasonParams: { billSeq },
        amount: paid,
        source: "bill",
        refId: billRef.id,
        createdBy,
      });
    }

    tx.set(reportRef, {
      type: "bill",
      refId: billRef.id,
      billId: billRef.id,
      billSeq,
      amount: paid,
      date: serverTimestamp(),
      createdBy,
    });
  });

  return { billId: billRef.id, billSeq: resultBillSeq };
}

// ==========================================================
// BILL REST PAYMENT (Reports page)
// ==========================================================
export async function payBillRest({ billId, amount, createdBy }) {
  if (!billId) throw new Error("MISSING_BILL");
  const paid = Number(amount) || 0;
  if (!(paid > 0)) throw new Error("INVALID_AMOUNT");

  const billRef = doc(db, "bills", billId);
  const caisseRef = doc(db, "caisse", "main");
  const settingsRef = doc(db, "settings", "main");
  const caisseTxRef = doc(collection(db, "caisseTransactions"));
  const reportRef = doc(collection(db, "reports"));
  const depenseRef = doc(collection(db, "depenses"));

  await runTransaction(db, async (tx) => {
    const billSnap = await tx.get(billRef);
    if (!billSnap.exists()) throw new Error("BILL_NOT_FOUND");

    const settingsSnap = await tx.get(settingsRef);
    const caisseSnap = await tx.get(caisseRef);

    const bill = billSnap.data();
    const currentRest = Number(bill.rest) || 0;
    if (paid > currentRest + 0.001) throw new Error("AMOUNT_EXCEEDS_REST");

    const settingsData = settingsSnap.exists() ? settingsSnap.data() : {};
    const caisseData = caisseSnap.exists() ? caisseSnap.data() : {};

    const initialValue =
      caisseData.initialValue != null
        ? Number(caisseData.initialValue)
        : Number(settingsData.caisseInitial) || 0;
    const currentBalance =
      caisseData.balance != null ? Number(caisseData.balance) : initialValue;
    const newBalance = currentBalance - paid;

    const newAmountPaid = (Number(bill.amountPaid) || 0) + paid;
    const newRest = Math.max(0, currentRest - paid);

    tx.update(billRef, {
      amountPaid: newAmountPaid,
      rest: newRest,
    });

    tx.set(
      caisseRef,
      {
        balance: newBalance,
        initialValue,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(caisseTxRef, {
      date: serverTimestamp(),
      type: "out",
      amount: paid,
      reasonKey: "caisse.reasons.billPayment",
      reasonParams: { billSeq: bill.seq },
      source: "bill_payment",
      refId: billId,
      balanceAfter: newBalance,
      createdBy,
    });

    tx.set(depenseRef, {
      date: serverTimestamp(),
      reasonKey: "depenses.reasons.billPayment",
      reasonParams: { billSeq: bill.seq },
      amount: paid,
      source: "bill_payment",
      refId: billId,
      createdBy,
    });

    tx.set(reportRef, {
      type: "bill_payment",
      refId: billId,
      billId,
      billSeq: bill.seq,
      amount: paid,
      date: serverTimestamp(),
      createdBy,
    });
  });
}

// ==========================================================
// POS SALE — complete point-of-sale transaction
// ==========================================================
/**
 * Complete a POS sale atomically.
 *
 * Effects:
 *   - products: quantite -= qty (negative allowed)
 *   - bills: new doc with type: "pos_sale", seq from counters/pos
 *   - counters/pos: increment
 *   - caisse: balance += amountPaid
 *   - caisseTransactions: type "in"
 *   - reports: type "pos_sale"
 *   - if rest > 0 → clients[clientId].ilMeDois += rest
 *
 * @param {object} p
 * @param {Array<{productId:string, code:string, name:string, prixVente:number, quantite:number}>} p.items
 * @param {number} p.amountPaid
 * @param {string|null} p.clientId
 * @param {string|null} p.clientName
 * @param {string} p.createdBy
 * @returns {Promise<{ billId: string, seq: number }>}
 */
export async function completePosSale({
  items,
  amountPaid,
  clientId,
  clientName,
  createdBy,
}) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("EMPTY_CART");
  }
  const paid = Number(amountPaid) || 0;
  if (paid < 0) throw new Error("INVALID_AMOUNT_PAID");

  const total = items.reduce(
    (s, i) => s + Number(i.prixVente) * Number(i.quantite),
    0
  );
  if (paid > total + 0.01) throw new Error("INVALID_AMOUNT_PAID");
  const rest = Math.max(0, total - paid);
  if (rest > 0 && !clientId) throw new Error("CLIENT_REQUIRED");

  const caisseRef = doc(db, "caisse", "main");
  const settingsRef = doc(db, "settings", "main");
  const counterRef = doc(db, "counters", "pos");
  const billRef = doc(collection(db, "bills"));
  const caisseTxRef = doc(collection(db, "caisseTransactions"));
  const reportRef = doc(collection(db, "reports"));

  const productRefs = items.map((i) => doc(db, "products", i.productId));
  const clientRef = clientId ? doc(db, "clients", clientId) : null;

  let resultSeq = 0;

  await runTransaction(db, async (tx) => {
    // ----- READ -----
    const settingsSnap = await tx.get(settingsRef);
    const caisseSnap = await tx.get(caisseRef);
    const counterSnap = await tx.get(counterRef);

    const productSnaps = await Promise.all(productRefs.map((r) => tx.get(r)));
    for (let i = 0; i < productSnaps.length; i++) {
      if (!productSnaps[i].exists()) throw new Error("PRODUCT_MISSING");
    }

    const clientSnap = clientRef ? await tx.get(clientRef) : null;
    if (clientRef && (!clientSnap || !clientSnap.exists())) {
      throw new Error("CLIENT_MISSING");
    }

    // ----- COMPUTE -----
    const settingsData = settingsSnap.exists() ? settingsSnap.data() : {};
    const caisseData = caisseSnap.exists() ? caisseSnap.data() : {};
    const counterStart = counterSnap.exists()
      ? Number(counterSnap.data().value) || 0
      : 0;
    const seq = counterStart + 1;
    resultSeq = seq;

    const initialValue =
      caisseData.initialValue != null
        ? Number(caisseData.initialValue)
        : Number(settingsData.caisseInitial) || 0;
    const currentBalance =
      caisseData.balance != null ? Number(caisseData.balance) : initialValue;
    const newBalance = currentBalance + paid;

    // ----- WRITE -----
    // 1. products: qty -=
    items.forEach((item, idx) => {
      const snap = productSnaps[idx];
      const currentQty = Number(snap.data().quantite) || 0;
      tx.update(productRefs[idx], {
        quantite: currentQty - Number(item.quantite),
        updatedAt: serverTimestamp(),
      });
    });

    // 2. bill doc
    tx.set(billRef, {
      type: "pos_sale",
      seq,
      items: items.map((i) => ({
        productId: i.productId,
        code: i.code,
        name: i.name,
        prixVente: Number(i.prixVente),
        quantite: Number(i.quantite),
        amount: Number(i.prixVente) * Number(i.quantite),
      })),
      total,
      amountPaid: paid,
      rest,
      clientId: clientId || null,
      clientName: clientName || null,
      createdAt: serverTimestamp(),
      createdBy,
    });

    // 3. counters
    tx.set(counterRef, { value: seq }, { merge: true });

    // 4. caisse
    tx.set(
      caisseRef,
      {
        balance: newBalance,
        initialValue,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    // 5. caisseTransactions
    tx.set(caisseTxRef, {
      date: serverTimestamp(),
      type: "in",
      amount: paid,
      reasonKey: "caisse.reasons.posSale",
      reasonParams: { seq },
      source: "pos_sale",
      refId: billRef.id,
      balanceAfter: newBalance,
      createdBy,
    });

    // 6. reports
    tx.set(reportRef, {
      type: "pos_sale",
      refId: billRef.id,
      billId: billRef.id,
      seq,
      amount: paid,
      total,
      rest,
      clientId: clientId || null,
      clientName: clientName || null,
      itemsCount: items.length,
      date: serverTimestamp(),
      createdBy,
    });

    // 7. client jeLuiDois += rest (if rest > 0) — this is a receivable
    if (rest > 0 && clientRef) {
      const clientData = clientSnap.data();
      const currentJeLuiDois = Number(clientData.jeLuiDois) || 0;
      tx.update(clientRef, {
        jeLuiDois: currentJeLuiDois + rest,
        updatedAt: serverTimestamp(),
      });
    }
  });

  return { billId: billRef.id, seq: resultSeq };
}

// ==========================================================
// PRODUCE PRODUCT (Manufacturing)
// ==========================================================
export async function produceProduct({ finalProductData, materialsToConsume, createdBy }) {
  const productsCounterRef = doc(db, "counters", "products");
  
  const newProductRef = doc(collection(db, "products"));
  const materialRefs = materialsToConsume.map((m) => doc(db, "products", m.id));

  await runTransaction(db, async (tx) => {
    // 1. READ
    const counterSnap = await tx.get(productsCounterRef);
    const materialSnaps = await Promise.all(materialRefs.map((r) => tx.get(r)));

    // 2. VALIDATE & COMPUTE
    for (let i = 0; i < materialSnaps.length; i++) {
      if (!materialSnaps[i].exists()) throw new Error("PRODUCT_MISSING");
      // Optional: We could strictly block if stock < qty, but per previous POS logic, we warn/allowed negative. Let's block here to be safe for manufacturing.
      const currentQty = Number(materialSnaps[i].data().quantite) || 0;
      if (currentQty < materialsToConsume[i].qty) {
        // Throw a custom error so UI can catch it
        throw new Error("INSUFFICIENT_STOCK");
      }
    }

    const counterStart = counterSnap.exists() ? Number(counterSnap.data().value) || 0 : 0;
    const newSeq = counterStart + 1;

    // 3. WRITE
    // a. Deduct materials
    materialsToConsume.forEach((mat, idx) => {
      const currentQty = Number(materialSnaps[idx].data().quantite) || 0;
      tx.update(materialRefs[idx], {
        quantite: currentQty - mat.qty,
        updatedAt: serverTimestamp(),
      });
    });

    // b. Create final product
    tx.set(newProductRef, {
      ...finalProductData,
      seq: newSeq,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy,
    });

    // c. Update counter
    tx.set(productsCounterRef, { value: newSeq }, { merge: true });
  });
}

// ==========================================================
// UPDATE PRODUCED PRODUCT (edit a manufactured product)
// ==========================================================
export async function updateProducedProduct({
  productId,
  oldQuantite,
  oldBom,
  finalProductData,
  newBom,
  createdBy,
}) {
  if (!productId) throw new Error("MISSING_PRODUCT");

  const productRef = doc(db, "products", productId);

  const oldMap = new Map();
  (oldBom || []).forEach((b) => {
    if (b.materialId) oldMap.set(b.materialId, Number(b.qty) || 0);
  });
  const newMap = new Map();
  (newBom || []).forEach((b) => {
    if (b.materialId) newMap.set(b.materialId, Number(b.qty) || 0);
  });
  const allMaterialIds = Array.from(
    new Set([...oldMap.keys(), ...newMap.keys()])
  );

  const matRefs = allMaterialIds.map((id) => doc(db, "products", id));

  await runTransaction(db, async (tx) => {
    const productSnap = await tx.get(productRef);
    if (!productSnap.exists()) throw new Error("PRODUCT_MISSING");

    const matSnaps = await Promise.all(matRefs.map((r) => tx.get(r)));

    const oldQty = Number(oldQuantite) || 0;
    const newQty = Number(finalProductData.quantite) || 0;

    const diffs = [];
    for (let i = 0; i < allMaterialIds.length; i++) {
      const id = allMaterialIds[i];
      const snap = matSnaps[i];
      if (!snap.exists()) continue; // deleted material — skip

      const oldPerUnit = oldMap.get(id) || 0;
      const newPerUnit = newMap.get(id) || 0;
      const oldTotal = oldPerUnit * oldQty;
      const newTotal = newPerUnit * newQty;
      const diff = newTotal - oldTotal;

      if (Math.abs(diff) < 1e-9) continue;

      const available = Number(snap.data().quantite) || 0;

      if (diff > 0 && available < diff - 1e-9) {
        throw new Error("INSUFFICIENT_STOCK");
      }

      diffs.push({ ref: matRefs[i], available, diff });
    }

    // Apply diffs — positive deducts, negative returns to stock
    for (const d of diffs) {
      const newStock = d.available - d.diff;
      tx.update(d.ref, {
        quantite: Math.round(newStock * 10000) / 10000,
        updatedAt: serverTimestamp(),
      });
    }

    // Update final product document
    tx.update(productRef, {
      ...finalProductData,
      bom: newBom.map((b) => ({
        materialId: b.materialId,
        qty: Number(b.qty),
      })),
      isProduced: true,
      updatedAt: serverTimestamp(),
      editedBy: createdBy || null,
    });
  });
}

// ==========================================================
// OTHER EXPENSE (Reports page → Other expenses tab)
// ==========================================================
export async function createOtherExpense({
  reason,
  description,
  productId,
  productName,
  quantity,
  amount,
  otherAmount,
  createdBy,
}) {
  if (!reason || !reason.trim()) throw new Error("REASON_REQUIRED");

  const amt = Number(amount) || 0;
  const otherAmt = Number(otherAmount) || 0;
  const qty = productId ? (Number(quantity) || 1) : 1;

  if (amt < 0 || otherAmt < 0) throw new Error("INVALID_AMOUNT");
  if (!productId && amt <= 0 && otherAmt <= 0) throw new Error("INVALID_AMOUNT");

  const total = amt * (productId ? qty : 1) + otherAmt;

  // Caisse deduction:
  //   - otherAmount always affects caisse (when > 0)
  //   - amount only affects caisse when NO product is selected
  let caisseDeduction = 0;
  if (otherAmt > 0) caisseDeduction += otherAmt;
  if (!productId && amt > 0) caisseDeduction += amt;

  const caisseRef = doc(db, "caisse", "main");
  const settingsRef = doc(db, "settings", "main");
  const reportRef = doc(collection(db, "reports"));
  const caisseTxRef = doc(collection(db, "caisseTransactions"));
  const depenseRef =
    caisseDeduction > 0 ? doc(collection(db, "depenses")) : null;
  const productRef = productId ? doc(db, "products", productId) : null;

  await runTransaction(db, async (tx) => {
    // ── READS ──
    const settingsSnap = await tx.get(settingsRef);
    const caisseSnap = await tx.get(caisseRef);
    const productSnap = productRef ? await tx.get(productRef) : null;

    if (productRef && (!productSnap || !productSnap.exists())) {
      throw new Error("PRODUCT_MISSING");
    }

    // ── COMPUTE ──
    const settingsData = settingsSnap.exists() ? settingsSnap.data() : {};
    const caisseData = caisseSnap.exists() ? caisseSnap.data() : {};
    const initialValue =
      caisseData.initialValue != null
        ? Number(caisseData.initialValue)
        : Number(settingsData.caisseInitial) || 0;
    const currentBalance =
      caisseData.balance != null ? Number(caisseData.balance) : initialValue;
    const newBalance = currentBalance - caisseDeduction;

    // ── WRITES ──
    // 1. Product stock (no caisse effect for product cost)
    if (productRef && productSnap && productSnap.exists()) {
      const currentQty = Number(productSnap.data().quantite) || 0;
      tx.update(productRef, {
        quantite: currentQty - qty,
        updatedAt: serverTimestamp(),
      });
    }

    // 2. Caisse + depense (only when there is an actual cash outflow)
    if (caisseDeduction > 0) {
      tx.set(
        caisseRef,
        {
          balance: newBalance,
          initialValue,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      tx.set(caisseTxRef, {
        date: serverTimestamp(),
        type: "out",
        amount: caisseDeduction,
        reasonKey: "caisse.reasons.otherExpense",
        reasonParams: { reason: reason.trim() },
        source: "other_expense",
        refId: reportRef.id,
        balanceAfter: newBalance,
        createdBy,
      });

      if (depenseRef) {
        tx.set(depenseRef, {
          date: serverTimestamp(),
          reasonKey: "depenses.reasons.otherExpense",
          reasonParams: { reason: reason.trim() },
          amount: caisseDeduction,
          source: "other_expense",
          refId: reportRef.id,
          createdBy,
        });
      }
    }

    // 3. Report document
    tx.set(reportRef, {
      type: "other_expense",
      refId: reportRef.id,
      reason: reason.trim(),
      description: (description || "").trim(),
      productId: productId || null,
      productName: productName || null,
      quantity: productId ? qty : null,
      amount: amt,
      otherAmount: otherAmt,
      total,
      date: serverTimestamp(),
      createdBy,
    });
  });
}

// ==========================================================
// DELETE OTHER EXPENSE (reverses stock + caisse + depense)
// ==========================================================
export async function deleteOtherExpense({ reportId }) {
  if (!reportId) throw new Error("MISSING_REPORT");

  const reportRef = doc(db, "reports", reportId);
  const reportSnap = await getDoc(reportRef);
  if (!reportSnap.exists()) throw new Error("REPORT_NOT_FOUND");
  const report = reportSnap.data();
  if (report.type !== "other_expense") throw new Error("NOT_OTHER_EXPENSE");

  // Find linked caisseTx + depense (queries must run outside the transaction)
  const [caisseTxSnap, depenseSnap] = await Promise.all([
    getDocs(
      query(
        collection(db, "caisseTransactions"),
        where("refId", "==", reportId),
        where("source", "==", "other_expense")
      )
    ),
    getDocs(
      query(
        collection(db, "depenses"),
        where("refId", "==", reportId),
        where("source", "==", "other_expense")
      )
    ),
  ]);

  const caisseTxRefs = caisseTxSnap.docs.map((d) => d.ref);
  const depenseRefs = depenseSnap.docs.map((d) => d.ref);

  let caisseRefund = 0;
  caisseTxSnap.docs.forEach((d) => {
    if (d.data().type === "out") {
      caisseRefund += Number(d.data().amount) || 0;
    }
  });

  const caisseRef = doc(db, "caisse", "main");
  const productRef = report.productId
    ? doc(db, "products", report.productId)
    : null;

  await runTransaction(db, async (tx) => {
    const caisseSnap = await tx.get(caisseRef);
    const productSnap = productRef ? await tx.get(productRef) : null;

    // Restore caisse
    if (caisseRefund > 0) {
      const caisseData = caisseSnap.exists() ? caisseSnap.data() : {};
      const currentBalance = Number(caisseData.balance) || 0;
      tx.set(
        caisseRef,
        {
          ...caisseData,
          balance: currentBalance + caisseRefund,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    // Restore product stock
    if (
      productRef &&
      productSnap &&
      productSnap.exists() &&
      report.quantity != null
    ) {
      const currentQty = Number(productSnap.data().quantite) || 0;
      tx.update(productRef, {
        quantite: currentQty + (Number(report.quantity) || 0),
        updatedAt: serverTimestamp(),
      });
    }

    // Delete linked docs + the report
    caisseTxRefs.forEach((r) => tx.delete(r));
    depenseRefs.forEach((r) => tx.delete(r));
    tx.delete(reportRef);
  });
}

// ==========================================================
// UPDATE OTHER EXPENSE (reverse old effects, apply new ones)
// ==========================================================
export async function updateOtherExpense({
  reportId,
  reason,
  description,
  productId,
  productName,
  quantity,
  amount,
  otherAmount,
  createdBy,
}) {
  if (!reportId) throw new Error("MISSING_REPORT");
  if (!reason || !reason.trim()) throw new Error("REASON_REQUIRED");

  const amt = Number(amount) || 0;
  const otherAmt = Number(otherAmount) || 0;
  const qty = productId ? Number(quantity) || 1 : 1;

  if (amt < 0 || otherAmt < 0) throw new Error("INVALID_AMOUNT");
  if (!productId && amt <= 0 && otherAmt <= 0) throw new Error("INVALID_AMOUNT");

  const total = amt * (productId ? qty : 1) + otherAmt;

  // New caisse deduction
  let newCaisseDeduction = 0;
  if (otherAmt > 0) newCaisseDeduction += otherAmt;
  if (!productId && amt > 0) newCaisseDeduction += amt;

  const reportRef = doc(db, "reports", reportId);
  const caisseRef = doc(db, "caisse", "main");

  // Load old report
  const oldReportSnap = await getDoc(reportRef);
  if (!oldReportSnap.exists()) throw new Error("REPORT_NOT_FOUND");
  const oldReport = oldReportSnap.data();
  if (oldReport.type !== "other_expense") throw new Error("NOT_OTHER_EXPENSE");

  // Find old caisseTx + depense
  const [oldCaisseTxSnap, oldDepenseSnap] = await Promise.all([
    getDocs(
      query(
        collection(db, "caisseTransactions"),
        where("refId", "==", reportId),
        where("source", "==", "other_expense")
      )
    ),
    getDocs(
      query(
        collection(db, "depenses"),
        where("refId", "==", reportId),
        where("source", "==", "other_expense")
      )
    ),
  ]);

  const oldCaisseTxRefs = oldCaisseTxSnap.docs.map((d) => d.ref);
  const oldDepenseRefs = oldDepenseSnap.docs.map((d) => d.ref);

  let oldCaisseDeduction = 0;
  oldCaisseTxSnap.docs.forEach((d) => {
    if (d.data().type === "out") {
      oldCaisseDeduction += Number(d.data().amount) || 0;
    }
  });

  // Prepare new linked docs (only when there's a deduction)
  const newCaisseTxRef =
    newCaisseDeduction > 0 ? doc(collection(db, "caisseTransactions")) : null;
  const newDepenseRef =
    newCaisseDeduction > 0 ? doc(collection(db, "depenses")) : null;

  // Product refs involved (old and/or new)
  const oldProductRef = oldReport.productId
    ? doc(db, "products", oldReport.productId)
    : null;
  const newProductRef = productId ? doc(db, "products", productId) : null;

  const uniqueProductRefs = [];
  const seenPaths = new Set();
  [oldProductRef, newProductRef].forEach((r) => {
    if (r && !seenPaths.has(r.path)) {
      seenPaths.add(r.path);
      uniqueProductRefs.push(r);
    }
  });
  const refByPath = new Map();
  uniqueProductRefs.forEach((r) => refByPath.set(r.path, r));

  await runTransaction(db, async (tx) => {
    const caisseSnap = await tx.get(caisseRef);
    const productSnaps = await Promise.all(
      uniqueProductRefs.map((r) => tx.get(r))
    );
    const productSnapMap = new Map();
    uniqueProductRefs.forEach((r, i) =>
      productSnapMap.set(r.path, productSnaps[i])
    );

    const caisseData = caisseSnap.exists() ? caisseSnap.data() : {};
    const currentBalance = Number(caisseData.balance) || 0;
    const newBalance =
      currentBalance + oldCaisseDeduction - newCaisseDeduction;

    // Compute stock deltas per product path
    // (positive = give back, negative = deduct)
    const stockDeltas = new Map();

    if (oldProductRef && oldReport.quantity != null) {
      const snap = productSnapMap.get(oldProductRef.path);
      if (snap?.exists()) {
        stockDeltas.set(
          oldProductRef.path,
          (stockDeltas.get(oldProductRef.path) || 0) +
            (Number(oldReport.quantity) || 0)
        );
      }
    }

    if (newProductRef) {
      const snap = productSnapMap.get(newProductRef.path);
      if (!snap?.exists()) throw new Error("PRODUCT_MISSING");
      if (quantity != null) {
        stockDeltas.set(
          newProductRef.path,
          (stockDeltas.get(newProductRef.path) || 0) -
            (Number(quantity) || 0)
        );
      }
    }

    for (const [path, delta] of stockDeltas) {
      if (Math.abs(delta) < 1e-9) continue;
      const snap = productSnapMap.get(path);
      const ref = refByPath.get(path);
      const currentQty = Number(snap.data().quantite) || 0;
      tx.update(ref, {
        quantite: currentQty + delta,
        updatedAt: serverTimestamp(),
      });
    }

    // Delete old linked docs
    oldCaisseTxRefs.forEach((r) => tx.delete(r));
    oldDepenseRefs.forEach((r) => tx.delete(r));

    // Apply new caisse + depense if needed
    if (newCaisseDeduction > 0) {
      tx.set(
        caisseRef,
        { ...caisseData, balance: newBalance, updatedAt: serverTimestamp() },
        { merge: true }
      );

      tx.set(newCaisseTxRef, {
        date: serverTimestamp(),
        type: "out",
        amount: newCaisseDeduction,
        reasonKey: "caisse.reasons.otherExpense",
        reasonParams: { reason: reason.trim() },
        source: "other_expense",
        refId: reportId,
        balanceAfter: newBalance,
        createdBy,
      });

      tx.set(newDepenseRef, {
        date: serverTimestamp(),
        reasonKey: "depenses.reasons.otherExpense",
        reasonParams: { reason: reason.trim() },
        amount: newCaisseDeduction,
        source: "other_expense",
        refId: reportId,
        createdBy,
      });
    } else if (oldCaisseDeduction > 0) {
      // Was deducted, now no deduction → update caisse only
      tx.set(
        caisseRef,
        { ...caisseData, balance: newBalance, updatedAt: serverTimestamp() },
        { merge: true }
      );
    }

    // Update report doc
    tx.update(reportRef, {
      reason: reason.trim(),
      description: (description || "").trim(),
      productId: productId || null,
      productName: productName || null,
      quantity: productId ? qty : null,
      amount: amt,
      otherAmount: otherAmt,
      total,
    });
  });
}