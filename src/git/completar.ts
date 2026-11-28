import type { SesionGit } from './comandos';

const COMANDOS = ['git', 'ls', 'cat', 'echo', 'touch', 'rm', 'pwd', 'clear', 'help'];
const SUBCOMANDOS = ['init', 'status', 'add', 'commit', 'log', 'diff', 'restore', 'branch', 'switch', 'checkout', 'merge'];
const CON_RAMA = new Set(['switch', 'checkout', 'merge', 'branch']);

export interface Completado {
  /** La línea con la palabra completada (o igual, si no hubo una sola opción). */
  linea: string;
  /** Las opciones posibles cuando hay más de una. */
  opciones: string[];
}

/** Prefijo común más largo de varias palabras. */
function prefijoComun(palabras: string[]): string {
  if (!palabras.length) return '';
  let p = palabras[0];
  for (const w of palabras) while (!w.startsWith(p)) p = p.slice(0, -1);
  return p;
}

/** Completa la última palabra de la línea, como Tab en una terminal. */
export function completar(linea: string, sesion: SesionGit): Completado {
  const partes = linea.split(' ');
  const ultima = partes[partes.length - 1];
  const previas = partes.slice(0, -1).filter(Boolean);
  let candidatos: string[];
  if (previas.length === 0) candidatos = COMANDOS;
  else if (previas[0] === 'git' && previas.length === 1) candidatos = SUBCOMANDOS;
  else if (previas[0] === 'git' && CON_RAMA.has(previas[1])) candidatos = [...(sesion.repo?.ramas.keys() ?? []), ...sesion.archivos.keys()];
  else candidatos = [...sesion.archivos.keys()];

  const opciones = [...new Set(candidatos)].filter((c) => c.startsWith(ultima)).sort();
  if (opciones.length === 0) return { linea, opciones: [] };
  const base = partes.slice(0, -1).join(' ');
  const junta = (palabra: string) => (base ? `${base} ${palabra}` : palabra);
  if (opciones.length === 1) return { linea: junta(opciones[0]) + ' ', opciones: [] };
  return { linea: junta(prefijoComun(opciones)), opciones };
}
