import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { ARTICLES, CATEGORIES, searchArticles } from "../lib/helpCenter.js";

test("aide : articles complets, identifiants uniques, sujets remplis", () => {
  assert.equal(new Set(ARTICLES.map((a) => a.id)).size, ARTICLES.length);
  const categories = CATEGORIES.map((c) => c.id);
  for (const a of ARTICLES) {
    assert.ok(categories.includes(a.category), a.id);
    assert.ok(a.steps?.length || a.text?.length, a.id);
    if (a.link) assert.ok(["page.js", "page.tsx"].some((f) => existsSync(`app/(app)${a.link.href}/${f}`)), a.link.href);
  }
  for (const id of categories) assert.ok(ARTICLES.some((a) => a.category === id), id);
});

test("aide : la recherche comprend les questions courantes", () => {
  const first = (q) => searchArticles(q)[0]?.id;
  assert.equal(first("Comment imprimer une facture ?"), "imprimer");
  assert.equal(first("mot de passe oublie"), "mot-de-passe");
  assert.equal(first("cachet"), "signature");
  assert.equal(first("j'ai payé mais bloqué"), "paye-bloque");
  assert.equal(first("relancer"), "relancer");
  assert.ok(searchArticles("acompte").some((a) => a.id === "encaisser"));
  assert.deepEqual(searchArticles("zzzz"), []);
  assert.deepEqual(searchArticles(""), []);
});
