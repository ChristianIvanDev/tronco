import type { Repo } from './repo';

export interface Nodo {
  id: string;
  mensaje: string;
  fila: number;
  carril: number;
  ramas: string[];
  head: boolean;
}

export interface Arista {
  desde: { fila: number; carril: number };
  hasta: { fila: number; carril: number };
}

export interface Grafo {
  nodos: Nodo[];
  aristas: Arista[];
  carriles: number;
}

/**
 * Acomoda los commits en filas (del más nuevo arriba al más viejo abajo) y carriles, como
 * git log --graph: cada carril «espera» al siguiente commit de una línea de historia. Un commit
 * ocupa el carril que lo esperaba (o uno nuevo); su primer padre hereda ese carril y los demás
 * padres, los de una fusión, abren otro.
 */
export function acomodar(repo: Repo): Grafo {
  const commits = repo.todos();
  const actual = repo.commitActual()?.id;
  const carriles: (string | null)[] = [];
  const posicion = new Map<string, { fila: number; carril: number }>();
  const nodos: Nodo[] = [];

  commits.forEach((c, fila) => {
    let carril = carriles.indexOf(c.id);
    if (carril === -1) {
      carril = carriles.indexOf(null);
      if (carril === -1) carril = carriles.push(null) - 1;
    }
    // Si dos carriles esperaban este commit (dos ramas que salieron de él), se juntan aquí.
    for (let k = 0; k < carriles.length; k++) if (k !== carril && carriles[k] === c.id) carriles[k] = null;
    carriles[carril] = c.padres[0] ?? null;
    for (const p of c.padres.slice(1)) {
      if (carriles.includes(p)) continue;
      const libre = carriles.indexOf(null);
      if (libre === -1) carriles.push(p);
      else carriles[libre] = p;
    }
    posicion.set(c.id, { fila, carril });
    nodos.push({ id: c.id, mensaje: c.mensaje, fila, carril, ramas: repo.ramasEn(c.id).sort(), head: c.id === actual });
  });

  const aristas: Arista[] = [];
  for (const c of commits) for (const p of c.padres) aristas.push({ desde: posicion.get(c.id)!, hasta: posicion.get(p)! });
  const usados = nodos.reduce((m, n) => Math.max(m, n.carril + 1), 0);
  return { nodos, aristas, carriles: usados };
}
