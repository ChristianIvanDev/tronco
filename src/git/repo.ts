/**
 * Un repositorio de Git en memoria, con las mismas ideas que el real:
 * - el directorio de trabajo (los archivos de la sesión),
 * - el índice o área de stage: la foto completa de lo que irá en el siguiente commit,
 * - los commits, cada uno con su foto de los archivos y sus padres,
 * - las ramas, que solo son nombres que apuntan a un commit, y HEAD, que dice dónde estás.
 */
export type Arbol = Map<string, string>;

export interface Commit {
  id: string;
  mensaje: string;
  padres: string[];
  arbol: Arbol;
  /** Orden de creación, para listar del más nuevo al más viejo. */
  orden: number;
}

export type Head = { rama: string } | { commit: string };

/** Hash corto y determinista (FNV-1a de 32 bits dos veces) para los identificadores de commit. */
export function hashCorto(texto: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x811c9dc5) >>> 0;
  }
  return (a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0')).slice(0, 7);
}

export function igualesArboles(a: Arbol, b: Arbol): boolean {
  if (a.size !== b.size) return false;
  for (const [k, v] of a) if (b.get(k) !== v) return false;
  return true;
}

export class Repo {
  readonly commits = new Map<string, Commit>();
  readonly ramas = new Map<string, string>();
  head: Head = { rama: 'main' };
  indice: Arbol = new Map();
  /** Una fusión con conflictos a medio resolver. */
  fusion: { rama: string; suyo: string; conflictos: Set<string>; antes: { head: Head; indice: Arbol; trabajo: Arbol } } | null = null;
  private orden = 0;

  /** Busca un commit por su identificador completo o por un prefijo de al menos 4 caracteres. */
  buscarCommit(prefijo: string): Commit | null {
    if (prefijo.length < 4) return null;
    const encontrados = [...this.commits.values()].filter((c) => c.id.startsWith(prefijo));
    return encontrados.length === 1 ? encontrados[0] : null;
  }

  /** ¿Es a ancestro de b (o el mismo)? */
  esAncestro(a: string, b: string): boolean {
    return this.historia(b).some((c) => c.id === a);
  }

  /** El ancestro común más reciente de dos commits: la base para combinarlos. */
  baseComun(a: string, b: string): Commit | null {
    const deA = new Set(this.historia(a).map((c) => c.id));
    return this.historia(b).find((c) => deA.has(c.id)) ?? null;
  }

  /** El commit al que apunta HEAD, o null si la rama todavía no tiene commits. */
  commitActual(): Commit | null {
    const id = 'rama' in this.head ? this.ramas.get(this.head.rama) : this.head.commit;
    return id ? this.commits.get(id)! : null;
  }

  ramaActual(): string | null {
    return 'rama' in this.head ? this.head.rama : null;
  }

  arbolActual(): Arbol {
    return this.commitActual()?.arbol ?? new Map();
  }

  /** Crea un commit con el índice y mueve la rama actual (o HEAD separado) hacia él. */
  confirmar(mensaje: string, padresExtra: string[] = []): Commit {
    const actual = this.commitActual();
    const padres = [...(actual ? [actual.id] : []), ...padresExtra];
    const arbol = new Map(this.indice);
    const contenido = [...arbol].sort().map(([k, v]) => `${k}\0${v}`).join('\0');
    let id = hashCorto(`${this.orden}|${mensaje}|${padres.join(',')}|${contenido}`);
    while (this.commits.has(id)) id = hashCorto(id + '!');
    const commit: Commit = { id, mensaje, padres, arbol, orden: this.orden++ };
    this.commits.set(id, commit);
    if ('rama' in this.head) this.ramas.set(this.head.rama, id);
    else this.head = { commit: id };
    return commit;
  }

  /** Todos los commits alcanzables desde uno, del más nuevo al más viejo. */
  historia(desde: string): Commit[] {
    const vistos = new Set<string>();
    const pila = [desde];
    while (pila.length) {
      const id = pila.pop()!;
      if (vistos.has(id)) continue;
      vistos.add(id);
      pila.push(...this.commits.get(id)!.padres);
    }
    return [...vistos].map((id) => this.commits.get(id)!).sort((a, b) => b.orden - a.orden);
  }

  /** Nombres de rama que apuntan a un commit. */
  ramasEn(id: string): string[] {
    return [...this.ramas].filter(([, c]) => c === id).map(([n]) => n);
  }

  /** Todos los commits del repositorio, del más nuevo al más viejo. */
  todos(): Commit[] {
    return [...this.commits.values()].sort((a, b) => b.orden - a.orden);
  }
}
