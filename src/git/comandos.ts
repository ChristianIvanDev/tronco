import { igualesArboles, Repo, type Arbol } from './repo';
import { r, Sesion, type Renglon } from './sesion';

const NO_REPO = r('fatal: no es un repositorio git. Empieza con: git init', 'error');

export interface Cambios {
  /** Entre el último commit y el índice: lo que irá en el próximo commit. */
  preparados: { archivo: string; tipo: 'nuevo' | 'modificado' | 'borrado' }[];
  /** Entre el índice y la carpeta de trabajo: cambios que aún no se agregan. */
  sinPreparar: { archivo: string; tipo: 'modificado' | 'borrado' }[];
  sinSeguimiento: string[];
}

/** Compara las tres fotos: último commit, índice y carpeta de trabajo. */
export function cambios(repo: Repo, trabajo: Arbol): Cambios {
  const head = repo.arbolActual();
  const idx = repo.indice;
  const preparados: Cambios['preparados'] = [];
  const nombres = new Set([...head.keys(), ...idx.keys()]);
  for (const f of [...nombres].sort()) {
    if (!head.has(f)) preparados.push({ archivo: f, tipo: 'nuevo' });
    else if (!idx.has(f)) preparados.push({ archivo: f, tipo: 'borrado' });
    else if (head.get(f) !== idx.get(f)) preparados.push({ archivo: f, tipo: 'modificado' });
  }
  const sinPreparar: Cambios['sinPreparar'] = [];
  for (const f of [...idx.keys()].sort()) {
    if (!trabajo.has(f)) sinPreparar.push({ archivo: f, tipo: 'borrado' });
    else if (trabajo.get(f) !== idx.get(f)) sinPreparar.push({ archivo: f, tipo: 'modificado' });
  }
  const sinSeguimiento = [...trabajo.keys()].filter((f) => !idx.has(f)).sort();
  return { preparados, sinPreparar, sinSeguimiento };
}

const ETIQUETA = { nuevo: 'nuevo archivo:', modificado: 'modificado:   ', borrado: 'borrado:      ' } as const;

/**
 * Sesión con Git: agrega el comando git a la terminal. Los mensajes imitan los de Git en
 * español para que lo aprendido sirva igual en una terminal de verdad.
 */
export class SesionGit extends Sesion {
  repo: Repo | null = null;

  constructor() {
    super();
    this.extra.set('git', (args) => this.git(args));
  }

  protected override ayudaExtra(): Renglon[] {
    return [
      r(''),
      r('Comandos de Git:', 'amarillo'),
      r('  git init · git status · git add <archivo> · git commit -m "mensaje"'),
      r('  git log [--oneline] · git diff [--staged] · git restore [--staged] <archivo>'),
      r('  git branch [nombre] · git switch [-c] <rama> · git checkout [-b] <rama>'),
      r('  git merge <rama>'),
    ];
  }

  private git(args: string[]): Renglon[] {
    const [sub, ...resto] = args;
    if (!sub) return [r('uso: git <comando>. Escribe help para ver los comandos.', 'aviso')];
    if (sub === 'init') return this.init();
    if (!this.repo) return [NO_REPO];
    const repo = this.repo;
    switch (sub) {
      case 'status':
        return this.status(repo);
      case 'add':
        return this.add(repo, resto);
      case 'commit':
        return this.commit(repo, resto);
      case 'log':
        return this.log(repo, resto);
      default:
        return this.otro(repo, sub, resto);
    }
  }

  /** Subcomandos que agregan las siguientes partes (ramas, merge, diff...). */
  protected otro(_repo: Repo, sub: string, _args: string[]): Renglon[] {
    return [r(`git: '${sub}' no es un comando de git que conozca aquí. Escribe help.`, 'error')];
  }

  private init(): Renglon[] {
    if (this.repo) return [r('Ya hay un repositorio aquí. git init no borra nada: lo reinicializa sin cambios.', 'aviso')];
    this.repo = new Repo();
    return [r('Inicializado repositorio Git vacío en /home/estudiante/proyecto/.git/', 'exito')];
  }

  private status(repo: Repo): Renglon[] {
    const rama = repo.ramaActual();
    const salida: Renglon[] = [rama ? r(`En la rama ${rama}`) : r(`HEAD desacoplada en ${repo.commitActual()!.id}`, 'aviso')];
    if (!repo.commitActual()) salida.push(r(''), r('No hay commits todavía'));
    const c = cambios(repo, this.archivos);
    if (c.preparados.length) {
      salida.push(r(''), r('Cambios a ser confirmados:'), r('  (usa "git restore --staged <archivo>..." para sacarlo del área de stage)', 'tenue'));
      for (const p of c.preparados) salida.push(r(`\t${ETIQUETA[p.tipo]} ${p.archivo}`, 'verde'));
    }
    if (c.sinPreparar.length) {
      salida.push(r(''), r('Cambios no preparados para el commit:'), r('  (usa "git add <archivo>..." para incluirlo en el commit)', 'tenue'));
      for (const p of c.sinPreparar) salida.push(r(`\t${ETIQUETA[p.tipo]} ${p.archivo}`, 'rojo'));
    }
    if (c.sinSeguimiento.length) {
      salida.push(r(''), r('Archivos sin seguimiento:'), r('  (usa "git add <archivo>..." para incluirlo en el commit)', 'tenue'));
      for (const f of c.sinSeguimiento) salida.push(r(`\t${f}`, 'rojo'));
    }
    if (!c.preparados.length && !c.sinPreparar.length && !c.sinSeguimiento.length) {
      salida.push(r(''), r(repo.commitActual() ? 'nada para hacer commit, el árbol de trabajo está limpio' : 'nada para hacer commit (crea un archivo y usa "git add" para rastrearlo)'));
    }
    return salida;
  }

  private add(repo: Repo, args: string[]): Renglon[] {
    if (!args.length) return [r('Nada especificado, nada agregado. ¿Quisiste decir "git add ."?', 'aviso')];
    const todos = args.includes('.') || args.includes('-A') || args.includes('--all');
    const archivos = todos ? [...new Set([...this.archivos.keys(), ...repo.indice.keys()])] : args;
    for (const f of archivos) {
      const enTrabajo = this.archivos.get(f);
      if (enTrabajo !== undefined) repo.indice.set(f, enTrabajo);
      else if (repo.indice.has(f)) repo.indice.delete(f); // agregar un borrado lo prepara
      else return [r(`fatal: la ruta '${f}' no coincide con ningún archivo`, 'error')];
    }
    return [];
  }

  private commit(repo: Repo, args: string[]): Renglon[] {
    const i = args.indexOf('-m');
    if (i === -1 || args[i + 1] === undefined) return [r('Aquí los commits llevan su mensaje en la misma línea: git commit -m "qué cambiaste"', 'aviso')];
    const mensaje = args[i + 1].trim();
    if (!mensaje) return [r('Abortando commit debido a que el mensaje está vacío.', 'error')];
    if (repo.commitActual() && igualesArboles(repo.indice, repo.arbolActual())) {
      const c = cambios(repo, this.archivos);
      return [
        r(`En la rama ${repo.ramaActual() ?? '(HEAD desacoplada)'}`),
        r(c.sinPreparar.length || c.sinSeguimiento.length ? 'no hay cambios agregados al commit (usa "git add")' : 'nada para hacer commit, el árbol de trabajo está limpio', 'aviso'),
      ];
    }
    if (!repo.commitActual() && repo.indice.size === 0) return [r('nada para hacer commit (crea un archivo y usa "git add" para rastrearlo)', 'aviso')];
    const antes = repo.arbolActual();
    const raiz = !repo.commitActual();
    const nuevo = repo.confirmar(mensaje);
    const cambiados = [...new Set([...antes.keys(), ...nuevo.arbol.keys()])].filter((f) => antes.get(f) !== nuevo.arbol.get(f)).length;
    return [
      r(`[${repo.ramaActual() ?? 'HEAD desacoplada'}${raiz ? ' (commit-raíz)' : ''} ${nuevo.id}] ${mensaje}`, 'exito'),
      r(` ${cambiados} ${cambiados === 1 ? 'archivo cambiado' : 'archivos cambiados'}`),
    ];
  }

  private log(repo: Repo, args: string[]): Renglon[] {
    const actual = repo.commitActual();
    if (!actual) return [r(`fatal: tu rama actual '${repo.ramaActual()}' no tiene ningún commit todavía`, 'error')];
    const corto = args.includes('--oneline');
    const salida: Renglon[] = [];
    for (const c of repo.historia(actual.id)) {
      const etiquetas = repo.ramasEn(c.id).map((n) => (n === repo.ramaActual() && c.id === actual.id ? `HEAD -> ${n}` : n));
      if (c.id === actual.id && !repo.ramaActual()) etiquetas.unshift('HEAD');
      const deco = etiquetas.length ? ` (${etiquetas.join(', ')})` : '';
      if (corto) salida.push({ texto: `${c.id}${deco} ${c.mensaje}`, tono: 'normal' });
      else {
        salida.push(r(`commit ${c.id}${deco}`, 'amarillo'));
        if (c.padres.length > 1) salida.push(r(`Merge: ${c.padres.join(' ')}`));
        salida.push(r(''), r(`    ${c.mensaje}`), r(''));
      }
    }
    return corto ? salida : salida.slice(0, -1);
  }
}
