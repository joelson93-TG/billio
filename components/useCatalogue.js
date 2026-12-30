"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { collection, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/firebase";

/** Catalogue de l'utilisateur connecté, trié par nom. */
export function useCatalogue() {
  const [state, setState] = useState({ uid: null, products: [], loading: true });

  useEffect(() => {
    let stop = () => {};
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      stop();
      if (!user) return setState({ uid: null, products: [], loading: false });
      stop = onSnapshot(
        collection(db, "users", user.uid, "products"),
        (snap) => {
          const products = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          products.sort((a, b) => String(a.name).localeCompare(String(b.name), "fr"));
          setState({ uid: user.uid, products, loading: false });
        },
        (error) => {
          console.error("Catalogue :", error);
          setState({ uid: user.uid, products: [], loading: false });
        }
      );
    });
    return () => { stop(); unsubscribe(); };
  }, []);

  return state;
}

/** Suggestions proposées pendant la saisie d'une désignation. */
export function CatalogueSuggestions({ products }) {
  return (
    <datalist id="catalogue">
      {products.map((p) => (
        <option key={p.id} value={p.name}>{Number(p.price).toLocaleString("fr-FR")} F</option>
      ))}
    </datalist>
  );
}
