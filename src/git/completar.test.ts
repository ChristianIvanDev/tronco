import { describe, expect, it } from 'vitest';
import { SesionGit } from './comandos';
import { completar } from './completar';

const sesion = () => {
  const s = new SesionGit();
  for (const l of ['git init', 'echo a > receta.txt', 'echo b > recuerdo.txt', 'git add .', 'git commit -m x', 'git branch sabores']) s.ejecutar(l);
  return s;
};

describe('completar', () => {
  it('completa el comando', () => {
    expect(completar('gi', sesion())).toEqual({ linea: 'git ', opciones: [] });
  });

  it('completa los subcomandos de git', () => {
    expect(completar('git com', sesion()).linea).toBe('git commit ');
    expect(completar('git s', sesion())).toEqual({ linea: 'git s', opciones: ['status', 'switch'] });
  });

  it('completa ramas después de switch', () => {
    expect(completar('git switch sab', sesion()).linea).toBe('git switch sabores ');
  });

  it('con varias opciones avanza hasta el prefijo común', () => {
    expect(completar('cat re', sesion())).toEqual({ linea: 'cat rec', opciones: ['receta.txt', 'recuerdo.txt'] });
  });

  it('sin opciones deja la línea igual', () => {
    expect(completar('cat zzz', sesion())).toEqual({ linea: 'cat zzz', opciones: [] });
  });
});
