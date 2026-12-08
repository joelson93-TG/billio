// lib/invoiceStore.js — écritures Firestore des factures, avec numéros uniques
import { collection, doc, getDocs, query, where, runTransaction, writeBatch } from "firebase/firestore";
import { db } from "@/firebase";

export class DuplicateNumberError extends Error {
  constructor(number) {
    super(`Le numéro ${number} est déjà utilisé.`);
    this.name = "DuplicateNumberError";
  }
}

export const newInvoiceRef = (uid) => doc(collection(db, "users", uid, "invoices"));

// Réservation d'un numéro : un document par numéro, créé dans la même transaction que la facture
const numberRef = (uid, number) => doc(db, "users", uid, "invoiceNumbers", encodeURIComponent(number));

/**
 * Crée (isNew) ou modifie une facture en garantissant que son numéro est libre.
 * `also(tx)` permet d'ajouter des écritures à la même transaction.
 */
export async function saveInvoice(uid, ref, data, { isNew = false, previousNumber, also } = {}) {
  // Les anciennes factures n'ont pas de réservation : on vérifie aussi la collection
  const same = await getDocs(query(collection(db, "users", uid, "invoices"), where("number", "==", data.number)));
  if (same.docs.some((d) => d.id !== ref.id)) throw new DuplicateNumberError(data.number);

  await runTransaction(db, async (tx) => {
    const reservation = numberRef(uid, data.number);
    const snap = await tx.get(reservation);
    if (snap.exists() && snap.data().invoiceId !== ref.id) throw new DuplicateNumberError(data.number);

    tx.set(reservation, { invoiceId: ref.id });
    if (previousNumber && previousNumber !== data.number) tx.delete(numberRef(uid, previousNumber));
    if (isNew) tx.set(ref, data);
    else tx.update(ref, data);
    also?.(tx);
  });
}

export async function deleteInvoice(uid, invoice) {
  const batch = writeBatch(db);
  batch.delete(doc(db, "users", uid, "invoices", invoice.id));
  if (invoice.number) batch.delete(numberRef(uid, invoice.number));
  await batch.commit();
}
