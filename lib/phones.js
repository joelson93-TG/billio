// lib/phones.js — lecture d'un champ téléphone pouvant contenir plusieurs numéros.

const TOGO = "228";
const MAX_NUMBERS = 3;

// Deux numéros collés sans séparateur
function splitGlued(digits) {
  if (digits.length === 16) return [digits.slice(0, 8), digits.slice(8)];
  if (digits.startsWith(TOGO) && digits.length === 19) return [digits.slice(0, 11), digits.slice(11)];
  if (digits.startsWith(TOGO) && digits.length === 22) return [digits.slice(0, 11), digits.slice(11)];
  return [digits];
}

/**
 * Renvoie les numéros au format international, sans doublon.
 * Exemples : "+228 90000001/91000002", "90 00 00 01 - 91 00 00 02", "90000001 ou 91000002".
 * Un numéro local à 8 chiffres est considéré comme togolais.
 */
export function parsePhones(raw) {
  const numbers = String(raw || "")
    .split(/[/,;|\n&]|\s+-\s+|\s+(?:ou|et)\s+/i)
    .flatMap((part) => splitGlued(part.replace(/\D/g, "").replace(/^00/, "")))
    .map((digits) => (digits.length === 8 ? TOGO + digits : digits))
    .filter((digits) => digits.length >= 10 && digits.length <= 15);

  return [...new Set(numbers)].slice(0, MAX_NUMBERS);
}
