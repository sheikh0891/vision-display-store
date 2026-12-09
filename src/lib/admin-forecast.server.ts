/** Indicative three-year forecast in FCFA. Server-only so the figures never ship in the public bundle. */
export const financialForecast = {
  columns: ["Année 1", "Année 2", "Année 3"],
  rows: [
    ["Nombre de boutiques", "500", "1 500", "3 000"],
    ["Panier moyen", "25 000", "28 000", "30 000"],
    ["Volume de ventes", "375 M", "1,26 Md", "2,7 Md"],
    ["Commission (5 %)", "18,75 M", "63 M", "135 M"],
    ["Abonnements boutiques", "0", "0", "0"],
    ["Publicité & autres", "10 M", "40 M", "100 M"],
    ["Revenus totaux", "28,75 M", "103 M", "235 M"],
  ],
  note: "Prévisions indicatives en FCFA, non garanties. Création de boutique gratuite, sans abonnement. M : millions ; Md : milliards.",
};
export type FinancialForecast = typeof financialForecast;
