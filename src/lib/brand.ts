/**
 * Charte graphique « Les Porteurs de Soins ».
 *
 * Couleurs relevées au pixel près sur le logo officiel (public/brand/).
 * Ce fichier est le miroir JS des jetons Tailwind `--color-brand-*`
 * déclarés dans src/app/globals.css : garder les deux en phase.
 */
export const BRAND_NAME = "Les Porteurs de Soins";

export const BRAND_COLORS = {
  /** Silhouettes et lettrage du logo */
  navy: "#244055",
  /** Globe et vêtements */
  teal: "#86b1b8",
  /** Robes : l'accent chaleureux */
  orange: "#e66637",
  /** Mains qui portent le monde */
  peach: "#e5b48a",
  /** Marine assombri (même teinte) : QR code, ombres */
  navyDeep: "#172c3c",
} as const;

/** Emblème du logo (sans le texte en arc), fond transparent. */
export const BRAND_EMBLEM = {
  src: "/brand/embleme-les-porteurs-de-soins.png",
  width: 836,
  height: 955,
} as const;

/** Confettis : exclusivement les teintes du logo (orange et bleu-vert dominants). */
export const CONFETTI_COLORS = [
  BRAND_COLORS.orange,
  BRAND_COLORS.teal,
  BRAND_COLORS.peach,
  BRAND_COLORS.navy,
  BRAND_COLORS.orange,
  BRAND_COLORS.teal,
];
