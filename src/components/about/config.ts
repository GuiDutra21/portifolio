// Ajustes do "Sobre mim".
export const ABOUT_CONFIG = {
  // Foto (as duas são geradas por tools/build_about_photo.py):
  //   "/about/photo-hd.webp" = a original em alta (foto_minha.jpeg), recortada
  //   "/about/photo.webp"    = a recortada anterior (image.png), menor
  photo: "/about/photo-hd.webp",
  // Quando o texto não cabe na altura da tela (desktop), a fonte diminui até
  // caber, mas no máximo até esta fração do tamanho normal (0.75 = 75%).
  minTextScale: 0.75,
};
