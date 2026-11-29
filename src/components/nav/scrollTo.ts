import { animate, type AnimationPlaybackControls } from "motion/react";
import { aboutRestScroll, aboutScrollLength } from "../hero/dive";

// Rolagem até uma tela do site, usada pelo menu e pela setinha do hero.
// No desktop o "Sobre" não é uma seção própria: ele aparece no meio da
// transição do hero, num ponto da rolagem. Por isso o destino é calculado em
// vez de só pular para um #id.

export type SectionId = "inicio" | "sobre" | "projetos";

// Velocidade da rolagem (segundos): base + por tela percorrida, com um teto
const SCROLL_BASE = 1.0;
const SCROLL_PER_SCREEN = 0.45;
const SCROLL_MAX = 4.0;

// posição de rolagem (px) onde cada tela está inteira
export function sectionTargets(dive: boolean): Record<SectionId | "sobreIn", number> {
  const top = (id: string) => {
    const el = document.getElementById(id);
    return el ? el.getBoundingClientRect().top + window.scrollY : 0;
  };
  const hero = top("inicio");
  // (dive) no meio da pausa do "Sobre", onde nada se mexe (HERO_MONITOR.aboutHold)
  const sobre = dive ? hero + (aboutRestScroll() / 100) * window.innerHeight : top("sobre");
  // (dive) onde o "Sobre" termina de aparecer: dali em diante conta como "Sobre"
  const sobreIn = dive ? hero + (aboutScrollLength() / 100) * window.innerHeight : sobre;
  return { inicio: hero, sobre, sobreIn, projetos: top("projetos") };
}

// O "smooth" do navegador é rápido demais (e não dá para controlar), então a
// rolagem é animada aqui: mais tempo quanto mais longe, para as transições do
// caminho terem tempo de aparecer. A pessoa mexer (rodinha, toque, teclado)
// interrompe a rolagem automática.
let current: AnimationPlaybackControls | null = null;
let interruptible = true;
const stop = () => interruptible && current?.stop();
if (typeof window !== "undefined") {
  window.addEventListener("wheel", stop, { passive: true });
  window.addEventListener("touchstart", stop, { passive: true });
  window.addEventListener("keydown", stop);
}

type Options = {
  duration?: number; // segundos (padrão: calculado pela distância)
  interruptible?: boolean; // false = rodinha/toque/teclado não interrompem
  ease?: [number, number, number, number]; // curva (padrão: suave nas duas pontas)
};

// true enquanto uma rolagem automática está acontecendo
export function isAutoScrolling() {
  return !!current && current.state === "running";
}

export function scrollToSection(id: SectionId, dive: boolean, reducedMotion: boolean, opts: Options = {}) {
  history.replaceState(null, "", id === "inicio" ? location.pathname : `#${id}`);
  const to = sectionTargets(dive)[id];
  current?.stop();
  if (reducedMotion) {
    window.scrollTo(0, to);
    return;
  }
  const from = window.scrollY;
  const screens = Math.abs(to - from) / window.innerHeight;
  // ~1,4 s para uma tela, até 4 s para o caminho inteiro (início → projetos)
  const duration = opts.duration ?? Math.min(SCROLL_MAX, SCROLL_BASE + screens * SCROLL_PER_SCREEN);
  interruptible = opts.interruptible ?? true;
  current = animate(from, to, {
    duration,
    ease: opts.ease ?? [0.45, 0, 0.25, 1],
    onUpdate: (y) => window.scrollTo(0, y),
  });
}
