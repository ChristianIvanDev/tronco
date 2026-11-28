/**
 * Comparar y combinar archivos por líneas, como lo hace Git.
 */

export const aLineas = (texto: string): string[] => (texto === '' ? [] : texto.replace(/\n$/, '').split('\n'));
export const aTexto = (lineas: string[]): string => (lineas.length ? lineas.join('\n') + '\n' : '');

/**
 * Pares de líneas iguales (índice en a, índice en b) de la subsecuencia común más larga.
 * Programación dinámica clásica: suficiente para los archivos pequeños del curso.
 */
export function lcs(a: string[], b: string[]): [number, number][] {
  const n = a.length;
  const m = b.length;
  const t: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const pares: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      pares.push([i, j]);
      i++;
      j++;
    } else if (t[i + 1][j] >= t[i][j + 1]) i++;
    else j++;
  }
  return pares;
}

export type LineaDiff = { tipo: ' ' | '-' | '+'; texto: string };

/** Diferencias línea por línea entre dos versiones. */
export function diferencias(antes: string[], despues: string[]): LineaDiff[] {
  const salida: LineaDiff[] = [];
  let i = 0;
  let j = 0;
  for (const [pi, pj] of [...lcs(antes, despues), [antes.length, despues.length] as [number, number]]) {
    while (i < pi) salida.push({ tipo: '-', texto: antes[i++] });
    while (j < pj) salida.push({ tipo: '+', texto: despues[j++] });
    if (i < antes.length && j < despues.length) salida.push({ tipo: ' ', texto: antes[i] });
    i = pi + 1;
    j = pj + 1;
  }
  return salida;
}

export interface Combinacion {
  lineas: string[];
  conflictos: number;
}

const igual = (a: string[], b: string[]) => a.length === b.length && a.every((x, k) => x === b[k]);

/**
 * Combinación de tres vías (diff3). Se buscan las líneas de la base que siguen iguales en las dos
 * versiones; entre una y otra quedan regiones que cambiaron. Si solo cambió un lado, se toma ese;
 * si los dos cambiaron igual, se toma una vez; si cambiaron distinto, es un conflicto y se dejan
 * las dos versiones entre marcas, como hace Git.
 */
export function combinar(base: string[], nuestro: string[], suyo: string[], etiquetas = { nuestro: 'HEAD', suyo: 'otra' }): Combinacion {
  const enA = new Map(lcs(base, nuestro));
  const enB = new Map(lcs(base, suyo));
  const lineas: string[] = [];
  let conflictos = 0;
  let i = 0;
  let ja = 0;
  let jb = 0;

  const resolver = (b: string[], a: string[], s: string[]) => {
    if (igual(a, b)) lineas.push(...s);
    else if (igual(s, b) || igual(a, s)) lineas.push(...a);
    else {
      conflictos++;
      lineas.push(`<<<<<<< ${etiquetas.nuestro}`, ...a, '=======', ...s, `>>>>>>> ${etiquetas.suyo}`);
    }
  };

  while (true) {
    // Siguiente línea de la base que sigue en su lugar en las dos versiones.
    let k = i;
    while (k < base.length && !(enA.has(k) && enB.has(k) && enA.get(k)! >= ja && enB.get(k)! >= jb)) k++;
    if (k >= base.length) {
      resolver(base.slice(i), nuestro.slice(ja), suyo.slice(jb));
      break;
    }
    const ma = enA.get(k)!;
    const mb = enB.get(k)!;
    resolver(base.slice(i, k), nuestro.slice(ja, ma), suyo.slice(jb, mb));
    lineas.push(base[k]);
    i = k + 1;
    ja = ma + 1;
    jb = mb + 1;
  }
  return { lineas, conflictos };
}
