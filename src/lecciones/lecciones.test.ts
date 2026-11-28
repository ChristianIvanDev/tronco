import { describe, expect, it } from 'vitest';
import { SesionGit } from '../git/comandos';
import { LECCIONES, sesionPara } from './lecciones';

/** La solución con el identificador real del primer commit en lugar del marcador. */
function resolver(id: string) {
  const l = LECCIONES.find((x) => x.id === id)!;
  const s = sesionPara(l);
  for (const linea of l.solucion) {
    const raiz = [...(s.repo?.commits.values() ?? [])].find((c) => c.padres.length === 0);
    s.ejecutar(linea.replace('<id del primer commit>', raiz?.id ?? ''));
  }
  return { l, s };
}

describe('lecciones', () => {
  it('los identificadores no se repiten', () => {
    expect(new Set(LECCIONES.map((l) => l.id)).size).toBe(LECCIONES.length);
  });

  it('el punto de partida de cada una se prepara sin errores', () => {
    for (const l of LECCIONES) {
      const s = new SesionGit();
      for (const linea of l.preparar) {
        const errores = s.ejecutar(linea).salida.filter((x) => x.tono === 'error');
        expect(errores, `${l.id}: ${linea}`).toEqual([]);
      }
      // La preparación no deja nada en el historial: los objetivos cuentan solo lo que hace quien aprende.
      expect(sesionPara(l).historial).toEqual([]);
    }
  });

  it('al empezar, ninguna lección está ya resuelta', () => {
    for (const l of LECCIONES) {
      const s = sesionPara(l);
      expect(l.objetivos.every((o) => o.cumplido(s))).toBe(false);
    }
  });

  for (const l of LECCIONES) {
    it(`la solución de «${l.titulo}» cumple todos sus objetivos`, () => {
      const { s } = resolver(l.id);
      const pendientes = l.objetivos.filter((o) => !o.cumplido(s)).map((o) => o.texto);
      expect(pendientes).toEqual([]);
    });
  }

  it('cada objetivo tiene pista y cada lección explicación y cierre', () => {
    for (const l of LECCIONES) {
      expect(l.explicacion.length).toBeGreaterThan(0);
      expect(l.cierre.length).toBeGreaterThan(0);
      for (const o of l.objetivos) expect(o.pista.length).toBeGreaterThan(0);
    }
  });

  it('el conflicto de la lección de conflictos aparece de verdad', () => {
    const s = sesionPara(LECCIONES.find((l) => l.id === 'conflictos')!);
    s.ejecutar('git merge cambio');
    expect(s.repo!.fusion?.conflictos.has('invitacion.txt')).toBe(true);
  });
});
