// lib/printPdf.js — « Imprimer » envoie à l'imprimante le même PDF que « Télécharger ».

/**
 * Ouvre la boîte d'impression sur le document jsPDF.
 * Renvoie "download" sur téléphone, où un PDF ne peut pas être imprimé depuis la page.
 */
export function printPdf(pdf, filename) {
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    pdf.save(filename);
    return "download";
  }
  document.getElementById("pdf-print-frame")?.remove();
  const url = URL.createObjectURL(pdf.output("blob"));
  const frame = document.createElement("iframe");
  frame.id = "pdf-print-frame";
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;";
  frame.onload = () => {
    try {
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } catch {
      window.open(url, "_blank");
    }
  };
  frame.src = url;
  document.body.appendChild(frame);
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
  return "print";
}
