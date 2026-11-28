import { aLineas, aTexto, combinar, diferencias } from './lineas';
import { igualesArboles, Repo, type Arbol, type Commit, type Head } from './repo';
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
      r('  git init · git status · git add <archivo> · git commit [-a] -m "mensaje"'),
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

  private otro(repo: Repo, sub: string, args: string[]): Renglon[] {
    switch (sub) {
      case 'branch':
        return this.branch(repo, args);
      case 'switch':
        return args[0] === '-c' || args[0] === '--create' ? this.crearYCambiar(repo, args[1]) : this.cambiar(repo, args[0]);
      case 'checkout':
        return args[0] === '-b' ? this.crearYCambiar(repo, args[1]) : this.checkout(repo, args[0]);
      case 'merge':
        return this.merge(repo, args);
      case 'diff':
        return this.diff(repo, args);
      case 'restore':
        return this.restore(repo, args);
      default:
        return [r(`git: '${sub}' no es un comando de git que conozca aquí. Escribe help.`, 'error')];
    }
  }

  /** Archivos con cambios sin confirmar (preparados o no). */
  private sucios(repo: Repo): Set<string> {
    const c = cambios(repo, this.archivos);
    return new Set([...c.preparados.map((x) => x.archivo), ...c.sinPreparar.map((x) => x.archivo)]);
  }

  /**
   * Lleva la carpeta de trabajo y el índice a otra foto, como al cambiar de rama. Si un cambio
   * sin confirmar se perdería, no hace nada y devuelve el error (Git hace lo mismo).
   */
  private moverA(repo: Repo, destino: Arbol): Renglon[] | null {
    const origen = repo.arbolActual();
    const sucios = this.sucios(repo);
    const distintos = [...new Set([...origen.keys(), ...destino.keys()])].filter((f) => origen.get(f) !== destino.get(f));
    const choques = distintos.filter(
      (f) => sucios.has(f) || (!origen.has(f) && !repo.indice.has(f) && this.archivos.has(f) && this.archivos.get(f) !== destino.get(f)),
    );
    if (choques.length) {
      return [
        r('error: tus cambios locales a los siguientes archivos serían sobrescritos:', 'error'),
        ...choques.map((x) => r(`\t${x}`, 'error')),
        r('Haz commit de tus cambios o descártalos con "git restore" antes de cambiar de rama.', 'aviso'),
      ];
    }
    for (const f of distintos) {
      const v = destino.get(f);
      if (v === undefined) {
        this.archivos.delete(f);
        repo.indice.delete(f);
      } else {
        this.archivos.set(f, v);
        repo.indice.set(f, v);
      }
    }
    return null;
  }

  private irA(repo: Repo, head: Head, commit: Commit | null): Renglon[] | null {
    const error = this.moverA(repo, commit?.arbol ?? new Map());
    if (error) return error;
    repo.head = head;
    return null;
  }

  private nombreValido(nombre: string | undefined): nombre is string {
    return !!nombre && /^[\p{L}\p{N}._/-]+$/u.test(nombre) && !nombre.startsWith('-') && !nombre.endsWith('/') && !nombre.includes('..');
  }

  private branch(repo: Repo, args: string[]): Renglon[] {
    const actual = repo.commitActual();
    if (!args.length) {
      const nombres = [...repo.ramas.keys()].sort();
      const salida = nombres.map((n) => (n === repo.ramaActual() ? r(`* ${n}`, 'verde') : r(`  ${n}`)));
      if (!repo.ramaActual() && actual) salida.unshift(r(`* (HEAD desacoplada en ${actual.id})`, 'verde'));
      return salida;
    }
    if (args[0] === '-d' || args[0] === '-D') {
      const nombre = args[1];
      if (!nombre || !repo.ramas.has(nombre)) return [r(`error: no se encontró la rama '${nombre ?? ''}'`, 'error')];
      if (nombre === repo.ramaActual()) return [r(`error: no puedes borrar la rama '${nombre}' porque estás en ella`, 'error')];
      const id = repo.ramas.get(nombre)!;
      if (args[0] === '-d' && (!actual || !repo.esAncestro(id, actual.id))) {
        return [r(`error: la rama '${nombre}' no está fusionada por completo.`, 'error'), r(`Si de verdad quieres borrarla, usa: git branch -D ${nombre}`, 'aviso')];
      }
      repo.ramas.delete(nombre);
      return [r(`Eliminada la rama ${nombre} (era ${id}).`)];
    }
    const nombre = args[0];
    if (!actual) return [r(`fatal: la rama '${repo.ramaActual()}' todavía no tiene commits. Haz tu primer commit antes de crear ramas.`, 'error')];
    if (!this.nombreValido(nombre)) return [r(`fatal: '${nombre}' no es un nombre de rama válido.`, 'error')];
    if (repo.ramas.has(nombre)) return [r(`fatal: una rama llamada '${nombre}' ya existe.`, 'error')];
    repo.ramas.set(nombre, actual.id);
    return [];
  }

  private enFusion(repo: Repo): Renglon[] | null {
    return repo.fusion ? [r('error: estás a mitad de una fusión. Resuelve los conflictos y haz commit, o cancélala con: git merge --abort', 'error')] : null;
  }

  private cambiar(repo: Repo, nombre: string | undefined): Renglon[] {
    const bloqueo = this.enFusion(repo);
    if (bloqueo) return bloqueo;
    if (!nombre) return [r('uso: git switch <rama>  (o git switch -c <rama> para crearla)', 'aviso')];
    if (!repo.ramas.has(nombre)) return [r(`fatal: referencia inválida: ${nombre}. Para crearla usa: git switch -c ${nombre}`, 'error')];
    if (nombre === repo.ramaActual()) return [r(`Ya en '${nombre}'`)];
    const error = this.irA(repo, { rama: nombre }, repo.commits.get(repo.ramas.get(nombre)!)!);
    return error ?? [r(`Cambiado a rama '${nombre}'`, 'exito')];
  }

  private crearYCambiar(repo: Repo, nombre: string | undefined): Renglon[] {
    const bloqueo = this.enFusion(repo);
    if (bloqueo) return bloqueo;
    const creada = this.branch(repo, [nombre ?? '']);
    if (creada.length) return creada;
    repo.head = { rama: nombre! };
    return [r(`Cambiado a nueva rama '${nombre}'`, 'exito')];
  }

  /** checkout a una rama, o a un commit (HEAD desacoplada) para ver cómo estaba el proyecto. */
  private checkout(repo: Repo, destino: string | undefined): Renglon[] {
    if (destino && repo.ramas.has(destino)) return this.cambiar(repo, destino);
    const bloqueo = this.enFusion(repo);
    if (bloqueo) return bloqueo;
    const commit = destino ? repo.buscarCommit(destino) : null;
    if (!commit) return [r(`error: '${destino ?? ''}' no coincide con ninguna rama ni commit conocido`, 'error')];
    const error = this.irA(repo, { commit: commit.id }, commit);
    return (
      error ?? [
        r(`Nota: cambiando a '${commit.id}'.`, 'aviso'),
        r('Estás en estado "HEAD desacoplada": puedes mirar y experimentar, pero los commits que hagas aquí no quedan en ninguna rama.'),
        r('Para volver: git switch main', 'tenue'),
      ]
    );
  }

  private merge(repo: Repo, args: string[]): Renglon[] {
    if (args[0] === '--abort') {
      if (!repo.fusion) return [r('fatal: no hay una fusión en curso que cancelar.', 'error')];
      const { antes } = repo.fusion;
      repo.head = antes.head;
      repo.indice = new Map(antes.indice);
      this.archivos.clear();
      for (const [k, v] of antes.trabajo) this.archivos.set(k, v);
      repo.fusion = null;
      return [r('Fusión cancelada: todo quedó como antes de empezarla.', 'exito')];
    }
    const bloqueo = this.enFusion(repo);
    if (bloqueo) return bloqueo;
    const nombre = args[0];
    const actual = repo.commitActual();
    if (!nombre) return [r('uso: git merge <rama>', 'aviso')];
    const suyoId = repo.ramas.get(nombre);
    if (!suyoId) return [r(`merge: ${nombre} - no es algo que se pueda fusionar`, 'error')];
    if (!actual) return [r('fatal: haz al menos un commit antes de fusionar.', 'error')];
    if (this.sucios(repo).size) return [r('error: tienes cambios sin confirmar. Haz commit antes de fusionar.', 'error')];
    if (repo.esAncestro(suyoId, actual.id)) return [r('Ya está actualizado.')];
    const suyo = repo.commits.get(suyoId)!;

    // Avance rápido: la rama actual no tiene nada propio, solo se mueve hacia adelante.
    if (repo.esAncestro(actual.id, suyoId)) {
      const error = this.moverA(repo, suyo.arbol);
      if (error) return error;
      if (repo.ramaActual()) repo.ramas.set(repo.ramaActual()!, suyoId);
      else repo.head = { commit: suyoId };
      return [r(`Actualizando ${actual.id}..${suyoId}`), r('Fast-forward (avance rápido): la rama solo se movió hacia adelante, sin commit de fusión.', 'exito')];
    }

    // Fusión de tres vías, archivo por archivo y línea por línea.
    const base = repo.baseComun(actual.id, suyoId)?.arbol ?? new Map<string, string>();
    const antes = { head: repo.head, indice: new Map(repo.indice), trabajo: new Map(this.archivos) };
    const conflictos = new Set<string>();
    const resultado: Arbol = new Map();
    for (const f of new Set([...base.keys(), ...actual.arbol.keys(), ...suyo.arbol.keys()])) {
      const b = base.get(f);
      const a = actual.arbol.get(f);
      const t = suyo.arbol.get(f);
      if (a === t) {
        if (a !== undefined) resultado.set(f, a);
      } else if (b === a) {
        if (t !== undefined) resultado.set(f, t);
      } else if (b === t) {
        if (a !== undefined) resultado.set(f, a);
      } else {
        const c = combinar(aLineas(b ?? ''), aLineas(a ?? ''), aLineas(t ?? ''), { nuestro: 'HEAD', suyo: nombre });
        resultado.set(f, aTexto(c.lineas));
        if (c.conflictos || a === undefined || t === undefined) conflictos.add(f);
      }
    }
    for (const f of new Set([...actual.arbol.keys(), ...resultado.keys()])) {
      const v = resultado.get(f);
      if (v === undefined) {
        this.archivos.delete(f);
        repo.indice.delete(f);
      } else {
        this.archivos.set(f, v);
        // Los archivos en conflicto se quedan sin preparar hasta que se resuelvan.
        if (!conflictos.has(f)) repo.indice.set(f, v);
      }
    }
    if (conflictos.size) {
      repo.fusion = { rama: nombre, suyo: suyoId, conflictos, antes };
      return [
        ...[...conflictos].map((f) => r(`CONFLICTO (contenido): conflicto de fusión en ${f}`, 'error')),
        r('Fusión automática falló; arregla los conflictos y luego haz commit del resultado.', 'aviso'),
        r('Edita el archivo (en el panel Archivos o con echo): deja lo que quieras conservar, borra las marcas <<<<<<< ======= >>>>>>> y usa git add.', 'tenue'),
      ];
    }
    const commit = repo.confirmar(`Merge branch '${nombre}'`, [suyoId]);
    return [r(`Fusión hecha por la estrategia 'ort'. Commit de fusión ${commit.id}.`, 'exito')];
  }

  private diff(repo: Repo, args: string[]): Renglon[] {
    const staged = args.includes('--staged') || args.includes('--cached');
    const antes = staged ? repo.arbolActual() : repo.indice;
    const despues = staged ? repo.indice : new Map([...this.archivos].filter(([f]) => repo.indice.has(f)));
    const salida: Renglon[] = [];
    for (const f of [...new Set([...antes.keys(), ...despues.keys()])].sort()) {
      const a = antes.get(f);
      const d = despues.get(f);
      if (a === d) continue;
      salida.push(r(`diff --git a/${f} b/${f}`, 'amarillo'));
      salida.push(r(a === undefined ? '--- /dev/null' : `--- a/${f}`), r(d === undefined ? '+++ /dev/null' : `+++ b/${f}`));
      for (const l of diferencias(aLineas(a ?? ''), aLineas(d ?? ''))) salida.push(r(`${l.tipo}${l.texto}`, l.tipo === '+' ? 'verde' : l.tipo === '-' ? 'rojo' : undefined));
    }
    return salida;
  }

  private restore(repo: Repo, args: string[]): Renglon[] {
    const staged = args.includes('--staged');
    const archivos = args.filter((a) => !a.startsWith('--'));
    if (!archivos.length) return [r('uso: git restore [--staged] <archivo>', 'aviso')];
    for (const f of archivos) {
      if (staged) {
        const v = repo.arbolActual().get(f);
        if (v === undefined && !repo.indice.has(f)) return [r(`error: la ruta '${f}' no está en el índice`, 'error')];
        if (v === undefined) repo.indice.delete(f);
        else repo.indice.set(f, v);
      } else {
        const v = repo.indice.get(f);
        if (v === undefined) return [r(`error: la ruta '${f}' no coincide con ningún archivo conocido por git`, 'error')];
        this.archivos.set(f, v);
      }
    }
    return [];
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
    if (repo.fusion) {
      const pendientes = [...repo.fusion.conflictos];
      salida.push(r(''), r(pendientes.length ? 'Tienes rutas no fusionadas.' : 'Todos los conflictos están resueltos, pero sigues fusionando.'));
      salida.push(r(pendientes.length ? '  (arregla los conflictos y usa "git add" en cada archivo)' : '  (usa "git commit" para terminar la fusión)', 'tenue'));
      if (pendientes.length) {
        salida.push(r(''), r('Rutas no fusionadas:'));
        for (const f of pendientes) salida.push(r(`\tambos modificados: ${f}`, 'rojo'));
      }
      c.sinPreparar = c.sinPreparar.filter((x) => !repo.fusion!.conflictos.has(x.archivo));
    }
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
    if (!repo.fusion && !c.preparados.length && !c.sinPreparar.length && !c.sinSeguimiento.length) {
      salida.push(r(''), r(repo.commitActual() ? 'nada para hacer commit, el árbol de trabajo está limpio' : 'nada para hacer commit (crea un archivo y usa "git add" para rastrearlo)'));
    }
    return salida;
  }

  private add(repo: Repo, args: string[]): Renglon[] {
    if (!args.length) return [r('Nada especificado, nada agregado. ¿Quisiste decir "git add ."?', 'aviso')];
    const todos = args.includes('.') || args.includes('-A') || args.includes('--all');
    const archivos = todos ? [...new Set([...this.archivos.keys(), ...repo.indice.keys()])] : args;
    const avisos: Renglon[] = [];
    for (const f of archivos) {
      const enTrabajo = this.archivos.get(f);
      if (repo.fusion?.conflictos.delete(f) && enTrabajo?.includes('<<<<<<<')) {
        avisos.push(r(`aviso: ${f} todavía tiene marcas de conflicto; quedó marcado como resuelto así.`, 'aviso'));
      }
      if (enTrabajo !== undefined) repo.indice.set(f, enTrabajo);
      else if (repo.indice.has(f)) repo.indice.delete(f); // agregar un borrado lo prepara
      else return [r(`fatal: la ruta '${f}' no coincide con ningún archivo`, 'error')];
    }
    return avisos;
  }

  private commit(repo: Repo, args: string[]): Renglon[] {
    // -a prepara antes los archivos que Git ya conoce (no los nuevos); -am es la forma corta de -a -m.
    const todos = args.includes('-a') || args.includes('-am');
    const i = args.findIndex((a) => a === '-m' || a === '-am');
    if (i === -1 || args[i + 1] === undefined) return [r('Aquí los commits llevan su mensaje en la misma línea: git commit -m "qué cambiaste"', 'aviso')];
    if (todos) {
      for (const f of [...repo.indice.keys()]) {
        const v = this.archivos.get(f);
        if (v === undefined) repo.indice.delete(f);
        else repo.indice.set(f, v);
        repo.fusion?.conflictos.delete(f);
      }
    }
    const mensaje = args[i + 1].trim();
    if (!mensaje) return [r('Abortando commit debido a que el mensaje está vacío.', 'error')];
    if (repo.fusion) {
      if (repo.fusion.conflictos.size) {
        return [
          r('error: no puedes hacer commit porque tienes archivos sin fusionar:', 'error'),
          ...[...repo.fusion.conflictos].map((f) => r(`\t${f}`, 'error')),
          r('Arréglalos y usa git add en cada uno.', 'aviso'),
        ];
      }
      const suyo = repo.fusion.suyo;
      repo.fusion = null;
      const c = repo.confirmar(mensaje, [suyo]);
      return [r(`[${repo.ramaActual() ?? 'HEAD desacoplada'} ${c.id}] ${mensaje}`, 'exito'), r(' Fusión terminada.')];
    }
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
