import { analizar, ErrorLinea } from './parser';

/** Cómo se colorea un renglón de la terminal. */
export type Tono = 'normal' | 'error' | 'exito' | 'aviso' | 'tenue' | 'verde' | 'rojo' | 'amarillo' | 'azul';

export interface Renglon {
  texto: string;
  tono?: Tono;
}

export interface Resultado {
  salida: Renglon[];
  /** El comando pidió limpiar la pantalla. */
  limpiar?: boolean;
}

export const r = (texto: string, tono?: Tono): Renglon => (tono ? { texto, tono } : { texto });

/** Nombres de archivo sencillos: letras, números, punto, guion y guion bajo; sin carpetas. */
export const NOMBRE_VALIDO = /^[\p{L}\p{N}._-]+$/u;

export const AYUDA: Renglon[] = [
  r('Comandos de la terminal:', 'amarillo'),
  r('  ls                       lista los archivos'),
  r('  cat <archivo>            muestra un archivo'),
  r('  echo <texto> > <archivo> escribe un archivo (con >> agrega al final)'),
  r('  touch <archivo>          crea un archivo vacío'),
  r('  rm <archivo>             borra un archivo'),
  r('  clear                    limpia la pantalla'),
];

/**
 * Una sesión de terminal: los archivos de la carpeta de trabajo y los comandos que los manejan.
 * Todo vive en memoria; nada toca el disco de quien usa la página.
 */
export class Sesion {
  readonly archivos = new Map<string, string>();
  /** Las líneas que se han ejecutado, en orden (las lecciones lo usan para sus objetivos). */
  readonly historial: string[] = [];
  /** Comandos que otros módulos agregan (por ejemplo, git). */
  protected readonly extra = new Map<string, (args: string[]) => Renglon[]>();

  ejecutar(texto: string): Resultado {
    if (texto.trim()) this.historial.push(texto.trim());
    let linea;
    try {
      linea = analizar(texto);
    } catch (e) {
      if (e instanceof ErrorLinea) return { salida: [r(e.message, 'error')] };
      throw e;
    }
    const [cmd, ...args] = linea.args;
    if (!cmd) return { salida: [] };

    if (linea.redireccion) {
      if (cmd !== 'echo') return { salida: [r('Aquí solo echo puede escribir en un archivo con > o >>.', 'error')] };
      const { modo, archivo } = linea.redireccion;
      if (!NOMBRE_VALIDO.test(archivo)) return { salida: [r(`«${archivo}» no es un nombre de archivo válido aquí: usa letras, números, punto o guion.`, 'error')] };
      const texto = args.join(' ') + '\n';
      this.archivos.set(archivo, modo === '>>' ? (this.archivos.get(archivo) ?? '') + texto : texto);
      return { salida: [] };
    }

    switch (cmd) {
      case 'ls':
        return { salida: this.archivos.size ? [r([...this.archivos.keys()].sort().join('  '))] : [] };
      case 'cat': {
        if (!args.length) return { salida: [r('cat: indica qué archivo mostrar, por ejemplo: cat notas.txt', 'error')] };
        const salida: Renglon[] = [];
        for (const a of args) {
          const contenido = this.archivos.get(a);
          if (contenido === undefined) salida.push(r(`cat: ${a}: no existe ese archivo`, 'error'));
          else salida.push(...contenido.replace(/\n$/, '').split('\n').map((t) => r(t)));
        }
        return { salida };
      }
      case 'echo':
        return { salida: [r(args.join(' '))] };
      case 'touch':
        for (const a of args) {
          if (!NOMBRE_VALIDO.test(a)) return { salida: [r(`«${a}» no es un nombre de archivo válido aquí.`, 'error')] };
          if (!this.archivos.has(a)) this.archivos.set(a, '');
        }
        return { salida: args.length ? [] : [r('touch: indica qué archivo crear', 'error')] };
      case 'rm': {
        if (!args.length) return { salida: [r('rm: indica qué archivo borrar', 'error')] };
        const salida: Renglon[] = [];
        for (const a of args) if (!this.archivos.delete(a)) salida.push(r(`rm: ${a}: no existe ese archivo`, 'error'));
        return { salida };
      }
      case 'pwd':
        return { salida: [r('/home/estudiante/proyecto')] };
      case 'clear':
        return { salida: [], limpiar: true };
      case 'help':
      case 'ayuda':
        return { salida: [...AYUDA, ...this.ayudaExtra()] };
      default: {
        const extra = this.extra.get(cmd);
        if (extra) return { salida: extra(args) };
        return { salida: [r(`${cmd}: no conozco ese comando. Escribe help para ver los que hay.`, 'error')] };
      }
    }
  }

  /** Ayuda de los comandos agregados por otros módulos. */
  protected ayudaExtra(): Renglon[] {
    return [];
  }
}
