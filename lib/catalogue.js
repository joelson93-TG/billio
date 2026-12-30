// lib/catalogue.js — articles et services enregistrés (sans dépendance, testable).

export const productKey = (name) =>
  String(name || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export const findProduct = (products, name) => {
  const key = productKey(name);
  return key ? products.find((p) => productKey(p.name) === key) : undefined;
};

/** Nouvelle désignation d'une ligne : si elle correspond à un article, son prix est repris. */
export function describeLine(item, description, products) {
  const product = findProduct(products, description);
  return product ? { ...item, description, unitPrice: product.price } : { ...item, description };
}
