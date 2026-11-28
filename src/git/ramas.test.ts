import { describe, expect, it } from 'vitest';
import { SesionGit } from './comandos';

function correr(s: SesionGit, ...lineas: string[]): string {
  let salida = '';
  for (const l of lineas) salida = s.ejecutar(l).salida.map((x) => x.texto).join('\n');
  return salida;
}

/** Un repositorio con un commit inicial: receta.txt con tres líneas. */
function base() {
  const s = new SesionGit();
  correr(s, 'git init', 'echo harina > receta.txt', 'echo huevo >> receta.txt', 'echo leche >> receta.txt', 'git add .', 'git commit -m "Receta base"');
  return s;
}

describe('ramas', () => {
  it('git branch crea y lista las ramas, con * en la actual', () => {
    const s = base();
    correr(s, 'git branch sabores');
    expect(correr(s, 'git branch')).toBe('* main\n  sabores');
  });

  it('no deja crear ramas antes del primer commit', () => {
    const s = new SesionGit();
    expect(correr(s, 'git init', 'git branch otra')).toMatch(/primer commit/);
  });

  it('rechaza nombres inválidos o repetidos', () => {
    const s = base();
    expect(correr(s, 'git branch -x')).toMatch(/no es un nombre de rama válido/);
    expect(correr(s, 'git branch main')).toMatch(/ya existe/);
  });

  it('switch cambia los archivos a los de la otra rama', () => {
    const s = base();
    correr(s, 'git switch -c chocolate', 'echo cacao >> receta.txt', 'echo nota > nota.txt', 'git add .', 'git commit -m "Con cacao"');
    correr(s, 'git switch main');
    expect(s.archivos.get('receta.txt')).toBe('harina\nhuevo\nleche\n');
    expect(s.archivos.has('nota.txt')).toBe(false);
    correr(s, 'git switch chocolate');
    expect(s.archivos.get('receta.txt')).toMatch(/cacao/);
  });

  it('no cambia de rama si se perderían cambios sin confirmar', () => {
    const s = base();
    correr(s, 'git switch -c otra', 'echo azúcar >> receta.txt', 'git add .', 'git commit -m "Azúcar"', 'git switch main', 'echo sal >> receta.txt');
    expect(correr(s, 'git switch otra')).toMatch(/serían sobrescritos[\s\S]*receta\.txt/);
    expect(s.repo!.ramaActual()).toBe('main');
    expect(s.archivos.get('receta.txt')).toMatch(/sal/);
  });

  it('borrar una rama fusionada sí, una sin fusionar pide -D', () => {
    const s = base();
    correr(s, 'git branch vieja', 'git switch -c nueva', 'echo x > x.txt', 'git add .', 'git commit -m "x"', 'git switch main');
    expect(correr(s, 'git branch -d vieja')).toMatch(/Eliminada/);
    expect(correr(s, 'git branch -d nueva')).toMatch(/git branch -D nueva/);
    expect(correr(s, 'git branch -D nueva')).toMatch(/Eliminada/);
    expect(correr(s, 'git branch -d main')).toMatch(/estás en ella/);
  });

  it('checkout a un commit deja HEAD desacoplada y se puede volver', () => {
    const s = base();
    const primero = s.repo!.commitActual()!.id;
    correr(s, 'echo pan >> receta.txt', 'git commit -m "no"', 'git add .', 'git commit -m "Con pan"');
    expect(correr(s, `git checkout ${primero.slice(0, 5)}`)).toMatch(/HEAD desacoplada/);
    expect(s.archivos.get('receta.txt')).not.toMatch(/pan/);
    expect(correr(s, 'git status')).toMatch(/HEAD desacoplada/);
    correr(s, 'git switch main');
    expect(s.archivos.get('receta.txt')).toMatch(/pan/);
  });
});

describe('merge', () => {
  it('avance rápido cuando main no tiene nada propio', () => {
    const s = base();
    correr(s, 'git switch -c extra', 'echo vainilla >> receta.txt', 'git add .', 'git commit -m "Vainilla"', 'git switch main');
    expect(correr(s, 'git merge extra')).toMatch(/Fast-forward/);
    expect(s.repo!.ramas.get('main')).toBe(s.repo!.ramas.get('extra'));
    expect(s.archivos.get('receta.txt')).toMatch(/vainilla/);
  });

  it('cambios en líneas distintas se fusionan con un commit de dos padres', () => {
    const s = base();
    correr(s, 'git switch -c dulce', 'echo "harina integral" > receta.txt', 'echo huevo >> receta.txt', 'echo leche >> receta.txt', 'git add .', 'git commit -m "Integral"');
    correr(s, 'git switch main', 'echo harina > receta.txt', 'echo huevo >> receta.txt', 'echo "leche de almendra" >> receta.txt', 'git add .', 'git commit -m "Almendra"');
    expect(correr(s, 'git merge dulce')).toMatch(/Fusión hecha/);
    expect(s.archivos.get('receta.txt')).toBe('harina integral\nhuevo\nleche de almendra\n');
    expect(s.repo!.commitActual()!.padres).toHaveLength(2);
    expect(correr(s, 'git log --oneline').split('\n')[0]).toMatch(/Merge branch 'dulce'/);
  });

  it('la misma línea cambiada distinto da conflicto, que se resuelve y se confirma', () => {
    const s = base();
    correr(s, 'git switch -c a', 'echo "harina de maíz" > receta.txt', 'echo huevo >> receta.txt', 'echo leche >> receta.txt', 'git add .', 'git commit -m "Maíz"');
    correr(s, 'git switch main', 'echo "harina de arroz" > receta.txt', 'echo huevo >> receta.txt', 'echo leche >> receta.txt', 'git add .', 'git commit -m "Arroz"');
    expect(correr(s, 'git merge a')).toMatch(/CONFLICTO[\s\S]*receta\.txt/);
    expect(s.archivos.get('receta.txt')).toMatch(/<<<<<<< HEAD\nharina de arroz\n=======\nharina de maíz\n>>>>>>> a/);
    expect(correr(s, 'git status')).toMatch(/ambos modificados: receta\.txt/);
    expect(correr(s, 'git commit -m "intento"')).toMatch(/sin fusionar/);
    expect(correr(s, 'git switch a')).toMatch(/mitad de una fusión/);
    correr(s, 'echo "harina de arroz y maíz" > receta.txt', 'echo huevo >> receta.txt', 'echo leche >> receta.txt', 'git add receta.txt');
    expect(correr(s, 'git commit -m "Las dos harinas"')).toMatch(/Fusión terminada/);
    expect(s.repo!.commitActual()!.padres).toHaveLength(2);
    expect(s.repo!.fusion).toBeNull();
  });

  it('git merge --abort deja todo como antes', () => {
    const s = base();
    correr(s, 'git switch -c a', 'echo uno > receta.txt', 'git add .', 'git commit -m "a"', 'git switch main', 'echo dos > receta.txt', 'git add .', 'git commit -m "b"');
    const antes = s.repo!.commitActual()!.id;
    correr(s, 'git merge a', 'git merge --abort');
    expect(s.repo!.fusion).toBeNull();
    expect(s.repo!.commitActual()!.id).toBe(antes);
    expect(s.archivos.get('receta.txt')).toBe('dos\n');
    expect(correr(s, 'git status')).toMatch(/limpio/);
  });

  it('ya fusionada no hace nada; con cambios sin confirmar no empieza', () => {
    const s = base();
    correr(s, 'git branch igual');
    expect(correr(s, 'git merge igual')).toMatch(/Ya está actualizado/);
    correr(s, 'git switch -c otra', 'echo y > y.txt', 'git add .', 'git commit -m "y"', 'git switch main', 'echo z >> receta.txt');
    expect(correr(s, 'git merge otra')).toMatch(/sin confirmar/);
  });
});

describe('diff y restore', () => {
  it('git diff muestra lo que cambió sin preparar, y --staged lo preparado', () => {
    const s = base();
    correr(s, 'echo harina > receta.txt', 'echo huevos >> receta.txt', 'echo leche >> receta.txt');
    expect(correr(s, 'git diff')).toBe(['diff --git a/receta.txt b/receta.txt', '--- a/receta.txt', '+++ b/receta.txt', ' harina', '-huevo', '+huevos', ' leche'].join('\n'));
    expect(correr(s, 'git diff --staged')).toBe('');
    correr(s, 'git add .');
    expect(correr(s, 'git diff')).toBe('');
    expect(correr(s, 'git diff --staged')).toMatch(/\+huevos/);
  });

  it('restore descarta cambios y restore --staged los saca del stage', () => {
    const s = base();
    correr(s, 'echo error > receta.txt', 'git add .', 'git restore --staged receta.txt');
    expect(correr(s, 'git status')).toMatch(/Cambios no preparados/);
    correr(s, 'git restore receta.txt');
    expect(s.archivos.get('receta.txt')).toBe('harina\nhuevo\nleche\n');
    expect(correr(s, 'git status')).toMatch(/limpio/);
  });
});

describe('detalles', () => {
  it('a mitad de una fusión, status no dice que el árbol está limpio', () => {
    const s = base();
    correr(s, 'git switch -c a', 'echo uno > receta.txt', 'git add .', 'git commit -m "a"', 'git switch main', 'echo dos > receta.txt', 'git add .', 'git commit -m "b"', 'git merge a');
    expect(correr(s, 'git status')).not.toMatch(/limpio/);
  });

  it('git commit -am prepara lo que Git ya conoce, pero no los archivos nuevos', () => {
    const s = base();
    correr(s, 'echo pan >> receta.txt', 'echo x > nuevo.txt');
    expect(correr(s, 'git commit -am "Con pan"')).toMatch(/\[main [0-9a-f]{7}\] Con pan/);
    expect(s.repo!.commitActual()!.arbol.get('receta.txt')).toMatch(/pan/);
    expect(s.repo!.commitActual()!.arbol.has('nuevo.txt')).toBe(false);
  });
});
