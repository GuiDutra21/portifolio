import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { useReducedMotion } from "motion/react";
import { scrollToSection, sectionTargets, type SectionId } from "./scrollTo";
import styles from "./Nav.module.css";

// Menu fixo no canto superior direito: Início · Sobre · Projetos.
// A rolagem até cada tela fica em scrollTo.ts (também usada pela setinha do hero).

type Id = SectionId;

const ITEMS: { id: Id; label: string }[] = [
  { id: "inicio", label: "Início" },
  { id: "sobre", label: "Sobre" },
  { id: "projetos", label: "Projetos" },
];

export function Nav({ dive }: { dive: boolean }) {
  const reducedMotion = useReducedMotion();
  const [active, setActive] = useState<Id>("inicio");

  // destaca a tela em que a pessoa está
  useEffect(() => {
    const update = () => {
      const t = sectionTargets(dive);
      const y = window.scrollY;
      const vh = window.innerHeight;
      if (y >= t.projetos - vh * 0.5) setActive("projetos");
      // (dive) conta como "Sobre" a partir de quando as linhas começam a revelá-lo
      else if (y >= (dive ? t.inicio + (t.sobreIn - t.inicio) * 0.6 : t.sobre - vh * 0.5)) setActive("sobre");
      else setActive("inicio");
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [dive]);

  // destaque dourado que desliza até o item ativo
  const list = useRef<HTMLUListElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const a = list.current?.querySelector<HTMLElement>(`[data-id="${active}"]`);
      if (a) setPill({ x: a.offsetLeft, w: a.offsetWidth });
    };
    measure();
    document.fonts?.ready.then(measure);
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [active]);

  const go = (e: MouseEvent, id: Id) => {
    e.preventDefault();
    scrollToSection(id, dive, !!reducedMotion);
  };

  return (
    <nav className={styles.nav} aria-label="Navegação principal">
      <ul ref={list} className={styles.list}>
        {pill && (
          <li
            className={styles.pill}
            aria-hidden="true"
            style={{ transform: `translateX(${pill.x}px)`, width: pill.w }}
          />
        )}
        {ITEMS.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              data-id={item.id}
              className={`${styles.link} ${active === item.id ? styles.active : ""}`}
              aria-current={active === item.id ? "location" : undefined}
              onClick={(e) => go(e, item.id)}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
