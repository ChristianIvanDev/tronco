import { describe, expect, it } from 'vitest';
import { SesionGit } from './comandos';
import { hashCorto } from './repo';

/** Ejecuta varias líneas y devuelve la salida de la última como texto. */
function correr(s: SesionGit, ...lineas: string[]): string {
  let salida = '';
  for (const l of lineas) salida = s.ejecutar(l).salida.map((x) => x.texto).join('\n');
  return salida;
}

const nueva = (...lineas: string[]) => {
  const s = new SesionGit();
  correr(s, 'git init', ...lineas);
  return s;
};

describe('git init', () => {
  it('sin repositorio, los demás comandos lo piden', () => {
    expect(correr(new SesionGit(), 'git status')).toMatch(/git init/);
  });

  it('crea el repositorio en la rama main', () => {
    const s = new SesionGit();
    expect(correr(s, 'git init')).toMatch(/Inicializado/);
    expect(correr(s, 'git status')).toMatch(/En la rama main[\s\S]*No hay commits todavía/);
  });
});

describe('git status y git add', () => {
  it('un archivo nuevo aparece sin seguimiento hasta agregarlo', () => {
    const s = nueva('echo hola > a.txt');
    expect(correr(s, 'git status')).toMatch(/Archivos sin seguimiento:[\s\S]*a\.txt/);
    expect(correr(s, 'git add a.txt', 'git status')).toMatch(/Cambios a ser confirmados:[\s\S]*nuevo archivo:\s+a\.txt/);
  });

  it('distingue lo preparado de lo que cambió después', () => {
    const s = nueva('echo hola > a.txt', 'git add a.txt', 'git commit -m "uno"', 'echo cambio > a.txt', 'git add a.txt', 'echo otro >> a.txt');
    const st = correr(s, 'git status');
    expect(st).toMatch(/Cambios a ser confirmados:[\s\S]*modificado:\s+a\.txt/);
    expect(st).toMatch(/Cambios no preparados[\s\S]*modificado:\s+a\.txt/);
  });

  it('git add . agrega todo, incluso un archivo borrado', () => {
    const s = nueva('echo a > a.txt', 'echo b > b.txt', 'git add .', 'git commit -m "dos"', 'rm a.txt', 'echo c > c.txt', 'git add .');
    expect(correr(s, 'git status')).toMatch(/borrado:\s+a\.txt[\s\S]*nuevo archivo:\s+c\.txt/);
  });

  it('avisa si el archivo no existe', () => {
    expect(correr(nueva(), 'git add nada.txt')).toMatch(/no coincide/);
  });

  it('con todo confirmado, el árbol está limpio', () => {
    expect(correr(nueva('echo a > a.txt', 'git add .', 'git commit -m "x"'), 'git status')).toMatch(/árbol de trabajo está limpio/);
  });
});

describe('git commit', () => {
  it('el primer commit es el commit raíz', () => {
    expect(correr(nueva('echo a > a.txt', 'git add .'), 'git commit -m "Primer commit"')).toMatch(/^\[main \(commit-raíz\) [0-9a-f]{7}\] Primer commit\n 1 archivo cambiado$/);
  });

  it('pide el mensaje con -m y rechaza uno vacío', () => {
    const s = nueva('echo a > a.txt', 'git add .');
    expect(correr(s, 'git commit')).toMatch(/-m/);
    expect(correr(s, 'git commit -m ""')).toMatch(/vacío/);
  });

  it('sin nada preparado no crea un commit', () => {
    const s = nueva('echo a > a.txt', 'git add .', 'git commit -m "uno"', 'echo b > a.txt');
    expect(correr(s, 'git commit -m "dos"')).toMatch(/no hay cambios agregados/);
    expect(s.repo!.commits.size).toBe(1);
  });

  it('solo confirma lo que está en el índice', () => {
    const s = nueva('echo a > a.txt', 'echo b > b.txt', 'git add a.txt', 'git commit -m "solo a"');
    expect([...s.repo!.commitActual()!.arbol.keys()]).toEqual(['a.txt']);
  });
});

describe('git log', () => {
  it('lista del más nuevo al más viejo, con HEAD y la rama', () => {
    const s = nueva('echo a > a.txt', 'git add .', 'git commit -m "uno"', 'echo b > a.txt', 'git add .', 'git commit -m "dos"');
    const log = correr(s, 'git log --oneline').split('\n');
    expect(log).toHaveLength(2);
    expect(log[0]).toMatch(/^[0-9a-f]{7} \(HEAD -> main\) dos$/);
    expect(log[1]).toMatch(/^[0-9a-f]{7} uno$/);
  });

  it('sin commits da un error claro', () => {
    expect(correr(nueva(), 'git log')).toMatch(/no tiene ningún commit/);
  });
});

describe('hashCorto', () => {
  it('siempre da 7 caracteres hexadecimales y es determinista', () => {
    expect(hashCorto('hola')).toMatch(/^[0-9a-f]{7}$/);
    expect(hashCorto('hola')).toBe(hashCorto('hola'));
    expect(hashCorto('hola')).not.toBe(hashCorto('hola!'));
  });
});
