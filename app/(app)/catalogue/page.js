"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { addDoc, collection, deleteDoc, doc, updateDoc } from "firebase/firestore";
import { db } from "@/firebase";
import { useCatalogue } from "@/components/useCatalogue";
import { useSubscription } from "@/components/SubscriptionProvider";
import { findProduct, productKey } from "@/lib/catalogue";

const EMPTY = { id: null, name: "", price: "" };

export default function CataloguePage() {
  const { uid, products, loading } = useCatalogue();
  const { isExpired } = useSubscription();
  const [form, setForm] = useState(EMPTY);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!loading && !uid) router.push("/login");
  }, [loading, uid, router]);

  const shown = products.filter((p) => productKey(p.name).includes(productKey(search)));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name || !uid || isExpired || saving) return;
    const same = findProduct(products, name);
    if (same && same.id !== form.id) return setMessage("Cet article existe déjà : modifiez-le dans la liste.");
    setSaving(true);
    setMessage("");
    try {
      const data = { name, price: Math.max(0, Math.round(Number(form.price) || 0)) };
      if (form.id) await updateDoc(doc(db, "users", uid, "products", form.id), data);
      else await addDoc(collection(db, "users", uid, "products"), { ...data, createdAt: new Date().toISOString() });
      setForm(EMPTY);
    } catch (error) {
      console.error("Erreur article :", error);
      setMessage("Enregistrement impossible. Réessayez.");
    } finally { setSaving(false); }
  };

  const handleDelete = async (product) => {
    if (isExpired || !window.confirm(`Supprimer « ${product.name} » du catalogue ?`)) return;
    try {
      await deleteDoc(doc(db, "users", uid, "products", product.id));
      if (form.id === product.id) setForm(EMPTY);
    } catch (error) {
      console.error("Erreur suppression :", error);
      setMessage("Suppression impossible. Réessayez.");
    }
  };

  return (
    <div className="max-w-3xl mx-auto w-full p-4 md:p-8 space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Catalogue</h1>
        <p className="text-sm text-gray-500 mt-1">
          Enregistrez vos articles et services. Sur une facture, choisissez la désignation et le prix se remplit tout seul.
        </p>
      </div>

      {isExpired && (
        <p className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
          Abonnement expiré : le catalogue est en lecture seule.
        </p>
      )}

      <form onSubmit={handleSubmit} className="bg-white border border-gray-200 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 sm:items-end">
        <label className="flex-1 min-w-0">
          <span className="block text-xs font-semibold text-gray-700 mb-1">Désignation</span>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={200} required
            className="w-full p-2.5 border rounded-xl text-base sm:text-sm" placeholder="Ex : Installation de caméra" />
        </label>
        <label className="sm:w-40">
          <span className="block text-xs font-semibold text-gray-700 mb-1">Prix unitaire (F)</span>
          <input type="number" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required
            className="w-full p-2.5 border rounded-xl text-base sm:text-sm text-right" placeholder="0" />
        </label>
        <div className="flex gap-2">
          <button type="submit" disabled={saving || isExpired}
            className="flex-1 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:bg-gray-300">
            {form.id ? "Enregistrer" : "Ajouter"}
          </button>
          {form.id && (
            <button type="button" onClick={() => { setForm(EMPTY); setMessage(""); }} className="px-3 py-2.5 text-sm font-semibold text-gray-600">Annuler</button>
          )}
        </div>
      </form>
      {message && <p role="alert" className="text-sm text-red-600">{message}</p>}

      {products.length > 5 && (
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Rechercher un article"
          className="w-full p-2.5 border rounded-xl bg-white text-base sm:text-sm" placeholder="Rechercher un article…" />
      )}

      <ul className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100">
        {shown.map((p) => (
          <li key={p.id} className="flex items-center gap-3 px-4 py-3">
            <span className="flex-1 min-w-0 break-words text-sm text-gray-900">{p.name}</span>
            <span className="text-sm font-bold whitespace-nowrap">{Number(p.price).toLocaleString("fr-FR")} F</span>
            <button type="button" onClick={() => { setForm({ id: p.id, name: p.name, price: p.price }); setMessage(""); window.scrollTo({ top: 0, behavior: "smooth" }); }}
              disabled={isExpired} className="text-sm font-semibold text-blue-600 disabled:text-gray-300">Modifier</button>
            <button type="button" onClick={() => handleDelete(p)} disabled={isExpired} className="text-sm font-semibold text-red-500 disabled:text-gray-300">Supprimer</button>
          </li>
        ))}
        {shown.length === 0 && (
          <li className="px-4 py-8 text-center text-sm text-gray-500">
            {loading ? "Chargement…" : products.length ? "Aucun article ne correspond." : "Votre catalogue est vide. Ajoutez votre premier article ci-dessus."}
          </li>
        )}
      </ul>
    </div>
  );
}
