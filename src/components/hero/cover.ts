import { HERO_CONFIG } from "./config";

// Proporção da imagem do céu (public/hero/background-base.webp); as outras
// camadas têm o mesmo tamanho
export const SKY_ASPECT = 1761 / 893;

// Tamanho da imagem do céu na tela, em alturas de tela (h = 1 → a imagem tem
// a altura da tela). Funciona como "cover" até a proporção
// HERO_CONFIG.maxZoomAspect: telas mais largas que isso (ex.: 21:9) não
// aproximam mais a cena; sobram laterais, preenchidas pelo reflexo da borda.
// Mesma conta do coverUv em glsl.ts.
export function coverSize(screenAspect: number, imgAspect = SKY_ASPECT) {
  const h = Math.max(1, Math.min(screenAspect, HERO_CONFIG.maxZoomAspect) / imgAspect);
  return { w: h * imgAspect, h };
}
