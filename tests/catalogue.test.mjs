import test from "node:test";
import assert from "node:assert/strict";
import { describeLine, findProduct } from "../lib/catalogue.js";

const products = [{ id: "1", name: "Installation de caméra", price: 25000 }];

test("catalogue : reconnaît l'article sans tenir compte des accents ni de la casse", () => {
  assert.equal(findProduct(products, "  installation  de CAMERA ").id, "1");
  assert.equal(findProduct(products, "Installation"), undefined);
  assert.equal(findProduct(products, ""), undefined);
});

test("catalogue : le prix est repris, sinon la ligne garde le sien", () => {
  const line = { id: "a", description: "", quantity: 3, unitPrice: 0 };
  assert.deepEqual(describeLine(line, "Installation de caméra", products), { ...line, description: "Installation de caméra", unitPrice: 25000 });
  assert.equal(describeLine({ ...line, unitPrice: 500 }, "Autre chose", products).unitPrice, 500);
});
