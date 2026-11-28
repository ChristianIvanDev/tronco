/**
 * Convierte una línea de la terminal en argumentos, como lo haría una shell sencilla:
 * respeta comillas dobles y simples, y reconoce la redirección a un archivo con > y >>.
 */
export interface Linea {
  args: string[];
  redireccion?: { modo: '>' | '>>'; archivo: string };
}

export class ErrorLinea extends Error {}

export function analizar(texto: string): Linea {
  const tokens: { valor: string; literal: boolean }[] = [];
  let actual = '';
  let hay = false; // distingue "" (argumento vacío) de no tener argumento
  let literal = false; // un > entre comillas es texto, no redirección
  let comilla: '"' | "'" | null = null;

  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comilla) {
      if (c === comilla) comilla = null;
      else if (c === '\\' && comilla === '"' && (texto[i + 1] === '"' || texto[i + 1] === '\\')) actual += texto[++i];
      else actual += c;
      continue;
    }
    if (c === '"' || c === "'") {
      comilla = c;
      hay = true;
      literal = true;
    } else if (c === ' ' || c === '\t') {
      if (hay) tokens.push({ valor: actual, literal });
      actual = '';
      hay = false;
      literal = false;
    } else if (c === '>') {
      if (hay) tokens.push({ valor: actual, literal });
      const doble = texto[i + 1] === '>';
      if (doble) i++;
      tokens.push({ valor: doble ? '>>' : '>', literal: false });
      actual = '';
      hay = false;
      literal = false;
    } else {
      actual += c;
      hay = true;
    }
  }
  if (comilla) throw new ErrorLinea(`Falta cerrar las comillas ${comilla}`);
  if (hay) tokens.push({ valor: actual, literal });

  const args: string[] = [];
  let redireccion: Linea['redireccion'];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!t.literal && (t.valor === '>' || t.valor === '>>')) {
      const archivo = tokens[i + 1];
      if (!archivo || (!archivo.literal && (archivo.valor === '>' || archivo.valor === '>>'))) throw new ErrorLinea(`Falta el nombre del archivo después de ${t.valor}`);
      redireccion = { modo: t.valor, archivo: archivo.valor };
      i++;
    } else args.push(t.valor);
  }
  return redireccion ? { args, redireccion } : { args };
}
