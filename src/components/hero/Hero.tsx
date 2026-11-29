import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Canvas } from "@react-three/fiber";
import { useInView, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { About } from "../about/About";
import { Projects } from "../projects/Projects";
import { isAutoScrolling, scrollToSection } from "../nav/scrollTo";
import { HERO_ASSETS, HERO_CONFIG, HERO_MONITOR, HERO_TEXT } from "./config";
import { diveFrame, diveScrollLength, diveState, monitorFrame, scrollToPhases, type Rect } from "./dive";
import { HeroScene } from "./HeroScene";
import { coverSize } from "./cover";
import { Sparks } from "./Sparks";
import styles from "./Hero.module.css";

// Base da pessoa na imagem do céu (fração da altura; public/hero/person-layer.png)
const PERSON_BOTTOM = 837 / 893;

// Onde um ponto da imagem do céu cai na tela (frações), com o enquadramento
// "cover" das camadas (mesma conta do coverUv em glsl.ts).
function imageToScreen(fx: number, fy: number) {
  const rs = window.innerWidth / window.innerHeight;
  const c = coverSize(rs);
  const sx = rs / c.w; // largura da tela / largura da imagem
  const sy = 1 / c.h; // altura da tela / altura da imagem
  // (a cena sobe HERO_CONFIG.sceneShift da altura da tela)
  return { x: (fx - 0.5) / sx + 0.5, y: (fy - 0.5) / sy + 0.5 - HERO_CONFIG.sceneShift };
}

type Props = {
  // true = transição para o "Sobre" (o "Sobre" fica dentro do palco do hero)
  dive: boolean;
};

export function Hero({ dive }: Props) {
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const screenEl = useRef<HTMLDivElement>(null);
  const previewEl = useRef<HTMLDivElement>(null);
  const monitor = useRef({ x: 0, y: 0, w: 1, h: 1 }); // tela do monitor, em px
  const lastCover = useRef(0); // quanto da largura a tela do monitor cobria no frame anterior
  const [ready, setReady] = useState(false);

  // Entrada: a página começa no fundo escuro e a cena 3D aparece com um fade
  // quando já está desenhada (sem a troca brusca da imagem pela cena). Se ela
  // demorar (internet lenta, sem WebGL), a imagem estática entra no lugar.
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);
  const onSceneReady = useCallback(() => setLoaded(true), []);
  useEffect(() => {
    const t = window.setTimeout(() => setSlow(true), 3500);
    return () => window.clearTimeout(t);
  }, []);
  // o menu (fora do hero) também espera: ele lê esta marca no <html>
  useLayoutEffect(() => {
    document.documentElement.dataset.heroIntro = loaded || slow ? "1" : "0";
  }, [loaded, slow]);

  // Câmera indo até a tela do monitor: a cena inteira e a tela do monitor
  // crescem JUNTAS (como uma coisa só), a partir do monitor, que vai para o
  // centro. O zoom é "geométrico" (mesmo ritmo do começo ao fim) e, no fim, a
  // tela do monitor ocupa exatamente a tela toda.
  // A tela é HTML (fica nítida em qualquer tamanho) e mostra a tela de
  // projetos em miniatura; a cena em volta desfoca, como uma câmera focada
  // na tela (a imagem não tem resolução para um zoom tão grande).
  const placeCamera = useCallback((mf: ReturnType<typeof monitorFrame>, done: boolean, baseBlur: number) => {
    const el = screenEl.current;
    const pv = previewEl.current;
    const sc = scene.current;
    if (!el || !pv || !sc) return;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const mon = monitor.current;
    const u = mf.approach;
    // zoom: de 1 até a tela do monitor ter a largura da tela
    const zoomEnd = W / mon.w;
    const S = Math.pow(zoomEnd, u);
    // a tela do monitor só muda de proporção no fim (até a da tela), quando
    // já ocupa quase tudo; antes disso ela acompanha o monitor da cena
    const a0 = mon.w / mon.h;
    const morph = Math.min(1, Math.max(0, (u - 0.75) / 0.25));
    const aspect = a0 * Math.pow(W / H / a0, morph * morph * (3 - 2 * morph));
    const w = mon.w * S;
    const h = w / aspect;
    // o monitor vem para o centro (a câmera desce e o fundo sobe), chegando
    // lá um pouco antes do fim da aproximação
    const c = 1 - Math.pow(1 - Math.min(1, u / HERO_MONITOR.centerBy), 2);
    const cx = mon.x + (W / 2 - mon.x) * c;
    const cy = mon.y + (H / 2 - mon.y) * c;

    // cena: o ponto do monitor fica preso ao centro da tela do monitor
    if (u > 0) {
      sc.style.transform = `translate(${(cx - mon.x * S).toFixed(2)}px, ${(cy - mon.y * S).toFixed(2)}px) scale(${S.toFixed(4)})`;
    } else {
      sc.style.transform = "";
    }
    // desfoque em px da imagem (o filtro cresce junto com o zoom); começa só
    // depois de um pouco de zoom, quando os pixels começariam a aparecer
    const dof = HERO_MONITOR.blur * Math.min(1, Math.max(0, (S - 1.3) / 2.5));
    const blur = baseBlur + dof;
    const dim = 1 - HERO_MONITOR.darken * u;
    const filters = [];
    if (blur > 0.02) filters.push(`blur(${blur.toFixed(2)}px)`);
    if (dim < 0.999) filters.push(`brightness(${dim.toFixed(3)})`);
    sc.style.filter = filters.length ? filters.join(" ") : "none";

    // moldura da tela: termina um pouco além das bordas, para a borda sumir
    const pad = 3 * u;
    el.style.width = `${(w + 2 * pad).toFixed(1)}px`;
    el.style.height = `${(h + 2 * pad).toFixed(1)}px`;
    el.style.transform = `translate(${(cx - w / 2 - pad).toFixed(1)}px, ${(cy - h / 2 - pad).toFixed(1)}px)`;
    // miniatura: termina exatamente na tela (igual à seção de verdade); some
    // no MESMO instante em que a seção de verdade aparece
    pv.style.visibility = mf.screenOn > 0 && !done ? "visible" : "hidden";
    pv.style.transform =
      u >= 1
        ? "none"
        : `translate(${(cx - w / 2).toFixed(2)}px, ${(cy - h / 2).toFixed(2)}px) scale(${(w / W).toFixed(5)}, ${(h / H).toFixed(5)})`;
  }, []);

  const { scrollYProgress } = useScroll({ target: track, offset: ["start start", "end end"] });

  // Aplica um instante da transição: estado das camadas WebGL + variáveis CSS
  const apply = useCallback(
    (scroll: number) => {
      const el = stage.current;
      if (!el || !dive) return;
      const { p, m } = scrollToPhases(scroll);
      diveState.progress = p;
      diveState.monitor = m;
      const f = diveFrame(p);
      const mf = monitorFrame(m);
      const w = el.clientWidth;
      el.style.setProperty("--text-out", f.textOut.toFixed(4));
      // links do hero deixam de ser clicáveis quando o texto já saiu
      el.dataset.textOut = f.textOut > 0.5 ? "1" : "0";
      el.style.setProperty("--line-l", `${(f.lineL * w).toFixed(1)}px`);
      el.style.setProperty("--line-r", `${(f.lineR * w).toFixed(1)}px`);
      el.style.setProperty("--line-op", f.lineOpacity.toFixed(4));
      el.style.setProperty("--line-grow", f.lineGrow.toFixed(4));
      el.style.setProperty("--reveal-on", f.splitting ? "1" : "0");
      // título "Minhas tecnologias": logo acima do mais alto dos dois mosaicos
      // (as áreas dos mosaicos são calculadas pela espiral, a cada frame)
      el.style.setProperty("--techs-op", f.techs.toFixed(4));
      const techsTop = Math.max(0.3, Math.min(diveState.mosaicRect[1], diveState.mosaicRectL[1]));
      el.style.setProperty("--techs-y", techsTop.toFixed(4));
      // "Sobre" → projetos: o "Sobre" sai, o monitor brilha e tudo dissolve
      el.style.setProperty("--about-out", mf.aboutOut.toFixed(4));
      el.style.setProperty("--screen-on", mf.screenOn.toFixed(4));
      // o brilho interno da moldura diminui enquanto ela cresce
      el.style.setProperty("--frame-glow", (1 - 0.7 * mf.approach).toFixed(4));
      // fim do trecho: a seção de projetos (que sobe por cima do fim do hero)
      // assume, exatamente onde a miniatura está; sem fade
      const root = document.documentElement;
      const done = m >= 0.999;
      root.style.setProperty("--projects-in", done ? "1" : "0");
      root.dataset.projectsReady = done ? "1" : "0";
      // (o desfoque do "Sobre" some enquanto a cena volta)
      placeCamera(mf, done, f.sceneBlur * (1 - mf.sceneIn));
      // tela do monitor já cobrindo boa parte da tela (rolando para baixo):
      // termina a rolagem sozinho, para os projetos ficarem interativos logo
      const W = window.innerWidth;
      const mon = monitor.current;
      const cover = (mon.w * Math.pow(W / mon.w, mf.approach)) / W;
      const at = HERO_MONITOR.interactiveAt;
      // (não interfere se já há uma rolagem automática, ex.: botão do menu)
      if (!done && at < 1 && lastCover.current < at && cover >= at && mf.approach > 0 && !isAutoScrolling()) {
        // começa já em movimento (a pessoa estava rolando) e freia no fim
        scrollToSection("projetos", true, false, {
          duration: HERO_MONITOR.finishDuration,
          interruptible: false,
          ease: [0.25, 0.6, 0.35, 1],
        });
      }
      lastCover.current = cover;
      setReady(f.ready && m < 0.02);
    },
    [dive, placeCamera],
  );

  useMotionValueEvent(scrollYProgress, "change", apply);

  // Liga/desliga a transição e acompanha o tamanho da tela
  useLayoutEffect(() => {
    diveState.active = dive;
    if (!dive) {
      diveState.progress = 0;
      document.documentElement.style.removeProperty("--projects-in");
      delete document.documentElement.dataset.projectsReady;
      return;
    }
    const resize = () => {
      diveState.beamX = imageToScreen(HERO_CONFIG.light.source[0], 0).x;
      stage.current?.style.setProperty("--beam-x", `${(diveState.beamX * 100).toFixed(2)}%`);
      const mon = imageToScreen(...HERO_MONITOR.focus);
      stage.current?.style.setProperty("--mon-x", `${(mon.x * 100).toFixed(2)}%`);
      stage.current?.style.setProperty("--mon-y", `${(mon.y * 100).toFixed(2)}%`);
      // tamanho da imagem do céu na tela ("cover") → tamanho da tela do monitor
      const W = window.innerWidth;
      const H = window.innerHeight;
      const c = coverSize(W / H);
      const imgW = c.w * H;
      const imgH = c.h * H;
      monitor.current = {
        x: mon.x * W,
        y: mon.y * H,
        w: HERO_MONITOR.screen[0] * imgW,
        h: HERO_MONITOR.screen[1] * imgH,
      };
      diveState.aspect = window.innerWidth / window.innerHeight;
      apply(scrollYProgress.get());
    };
    resize();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      diveState.active = false;
    };
  }, [dive, apply, scrollYProgress]);

  const onMeasure = useCallback(
    (photo: Rect, text: Rect) => {
      diveState.photoRect = photo;
      diveState.textRect = text;
      apply(scrollYProgress.get());
    },
    [apply, scrollYProgress],
  );

  // A cena WebGL só renderiza enquanto o hero aparece na tela
  const inView = useInView(track);
  const reducedMotion = useReducedMotion();

  // "Role para explorar": logo abaixo dos pés da pessoa (que muda de lugar
  // conforme o formato da tela), sem passar da borda de baixo
  const hint = useRef<HTMLDivElement>(null);
  const fallback = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    const place = () => {
      const el = hint.current;
      if (!el) return;
      const H = window.innerHeight;
      const feet = imageToScreen(0.5, PERSON_BOTTOM).y * H;
      const top = Math.min(feet + HERO_TEXT.scrollHintGap, H - el.offsetHeight - 12);
      el.style.top = `${top.toFixed(1)}px`;
      el.style.bottom = "auto";
      el.style.left = `${(imageToScreen(HERO_CONFIG.light.source[0], 0).x * 100).toFixed(2)}%`;
      // imagem estática (carregamento / sem WebGL): mesmo encaixe da cena
      const img = fallback.current;
      if (img) {
        const W = window.innerWidth;
        const c = coverSize(W / H);
        img.style.width = `${(c.w * H).toFixed(1)}px`;
        img.style.height = `${(c.h * H).toFixed(1)}px`;
        img.style.left = `${((W - c.w * H) / 2).toFixed(1)}px`;
        img.style.top = `${((H - c.h * H) / 2 - HERO_CONFIG.sceneShift * H).toFixed(1)}px`;
        // largura de cada lateral fora da imagem (fração da tela), para o degradê
        track.current?.style.setProperty("--side-w", Math.max(0, (W - c.w * H) / 2 / W).toFixed(4));
      }
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, []);

  return (
    <section
      ref={track}
      id="inicio"
      className={`${styles.track} ${dive ? "" : styles.still}`}
      aria-label="Início"
      style={
        {
          "--dive": `${diveScrollLength().toFixed(2)}svh`,
          "--scene-shift": HERO_CONFIG.sceneShift,
          "--bottom-fade": HERO_CONFIG.bottomFade,
          "--side-fade": HERO_CONFIG.sideFade,
          "--hint-btn": `${HERO_TEXT.scrollHintButton}px`,
        } as CSSProperties
      }
    >
      <div
        ref={stage}
        className={styles.stage}
        data-loaded={loaded ? "1" : "0"}
        data-slow={slow && !loaded ? "1" : "0"}
        data-intro={loaded || slow ? "1" : "0"}
      >
        <div ref={scene} className={styles.scene}>
          {/* Imagem estática: aparece enquanto a cena carrega ou sem WebGL */}
          <img ref={fallback} className={styles.fallback} src={HERO_ASSETS.sky} alt="" />
          <Canvas
            className={styles.canvas}
            flat
            frameloop={inView ? "always" : "never"}
            camera={{ fov: 30, position: [0, 0, 12] }}
            dpr={[1, HERO_CONFIG.maxDpr]}
            gl={{ antialias: false }}
            resize={{ offsetSize: true }}
            aria-hidden="true"
          >
            <Suspense fallback={null}>
              <HeroScene onReady={onSceneReady} />
            </Suspense>
          </Canvas>
          {/* base da cena: esconde a faixa sem imagem quando a cena sobe */}
          <div className={styles.bottomFade} aria-hidden="true" />
          {/* telas mais largas que a imagem (21:9): escurece as laterais */}
          <div className={styles.sideFade} aria-hidden="true" />
        </div>

        {dive && (
          <>
            <About mode="stage" onMeasure={onMeasure} ready={dive && ready} />
            {/* título sobre os cartões pousados, antes de virarem o "Sobre" */}
            <div className={styles.techs}>
              <h2 className={styles.techsTitle}>{HERO_TEXT.techsTitle}</h2>
              <span className={styles.techsMark} aria-hidden="true" />
            </div>
            {/* linhas de transformação: nascem no lugar do feixe e se separam */}
            <div className={`${styles.line} ${styles.lineL}`} aria-hidden="true" />
            <div className={`${styles.line} ${styles.lineR}`} aria-hidden="true" />
            <Sparks className={styles.sparks} />
            {/* "Sobre" → projetos: a tela do monitor crescendo até cobrir tudo */}
            <div ref={previewEl} className={styles.projectsPreview} aria-hidden="true">
              <Projects preview />
            </div>
            <div ref={screenEl} className={styles.monitorScreen} aria-hidden="true" />
          </>
        )}

        <div
          className={styles.content}
          style={
            {
              "--name-size": HERO_TEXT.nameSize,
              "--role-size": HERO_TEXT.roleSize,
            } as CSSProperties
          }
        >
          <div className={styles.exit}>
            <h1 className={styles.name}>{HERO_TEXT.name}</h1>
            <p className={styles.role}>{HERO_TEXT.role}</p>
            <ul className={styles.links}>
              {HERO_TEXT.links.map((l) => (
                <li key={l.label}>
                  <a href={l.href} target="_blank" rel="noreferrer">
                    {l.label}
                    <span aria-hidden="true">↗</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* embaixo da pessoa: convite para rolar; a setinha leva ao "Sobre" */}
        <div ref={hint} className={styles.scrollHint}>
          <span className={styles.scrollHintText}>{HERO_TEXT.scrollHint}</span>
          <button
            type="button"
            className={styles.scrollHintBtn}
            aria-label="Ir para o Sobre"
            onClick={() => scrollToSection("sobre", dive, !!reducedMotion)}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}
