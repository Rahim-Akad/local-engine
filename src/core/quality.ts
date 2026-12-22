// Пресеты качества (ТЗ §7 S6): мобильное железо получает дешевле-рендер без потери геймплея.
export type Quality = {
  antialias: boolean;
  pixelRatioCap: number;
  standardMaterials: boolean;
  propDensity: number;
  shadows: boolean;
};

const coarsePointer =
  typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
const mobileUA = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent);

export const quality: Quality =
  coarsePointer || mobileUA
    ? { antialias: false, pixelRatioCap: 1.5, standardMaterials: false, propDensity: 0.5, shadows: false }
    : { antialias: true, pixelRatioCap: 2, standardMaterials: true, propDensity: 2, shadows: true };

export const isMobile = coarsePointer || mobileUA;
