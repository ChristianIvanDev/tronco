import { describe, expect, it } from 'vitest';
import { SesionGit } from './comandos';
import { acomodar } from './grafo';

const sesion = (...lineas: string[]) => {
  const s = new SesionGit();
  for (const l of ['git init', ...lineas]) s.ejecutar(l);
  return s;
};

const commit = (n: string) => [`echo ${n} > ${n}.txt`, 'git add .', `git commit -m "${n}"`];

describe('acomodar', () => {
  it('una historia lineal queda en un solo carril, lo nuevo arriba', () => {
    const g = acomodar(sesion(...commit('a'), ...commit('b'), ...commit('c')).repo!);
    expect(g.carriles).toBe(1);
    expect(g.nodos.map((n) => n.mensaje)).toEqual(['c', 'b', 'a']);
    expect(g.aristas).toHaveLength(2);
  });

  it('marca HEAD y las ramas en su commit', () => {
    const g = acomodar(sesion(...commit('a'), 'git branch otra', ...commit('b')).repo!);
    expect(g.nodos[0]).toMatchObject({ mensaje: 'b', head: true, ramas: ['main'] });
    expect(g.nodos[1]).toMatchObject({ mensaje: 'a', head: false, ramas: ['otra'] });
  });

  it('dos ramas que divergen usan dos carriles y se juntan en su base', () => {
    const s = sesion(...commit('base'), 'git switch -c lado', ...commit('lado1'), 'git switch main', ...commit('main1'));
    const g = acomodar(s.repo!);
    expect(g.carriles).toBe(2);
    const base = g.nodos.find((n) => n.mensaje === 'base')!;
    const hijos = g.aristas.filter((a) => a.hasta.fila === base.fila);
    expect(hijos).toHaveLength(2);
  });

  it('una fusión tiene dos aristas hacia sus padres', () => {
    const s = sesion(...commit('base'), 'git switch -c lado', ...commit('lado1'), 'git switch main', ...commit('main1'), 'git merge lado');
    const g = acomodar(s.repo!);
    const fusion = g.nodos[0];
    expect(fusion.mensaje).toMatch(/Merge/);
    expect(g.aristas.filter((a) => a.desde.fila === fusion.fila)).toHaveLength(2);
    // Después de la fusión no quedan carriles de más.
    expect(g.carriles).toBe(2);
  });

  it('sin commits, el grafo está vacío', () => {
    expect(acomodar(sesion().repo!)).toEqual({ nodos: [], aristas: [], carriles: 0 });
  });
});
