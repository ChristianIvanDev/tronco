import { describe, expect, it } from 'vitest';
import { aLineas, aTexto, combinar, diferencias, lcs } from './lineas';

describe('líneas', () => {
  it('convierte texto en líneas y de regreso', () => {
    expect(aLineas('a\nb\n')).toEqual(['a', 'b']);
    expect(aLineas('')).toEqual([]);
    expect(aTexto(['a', 'b'])).toBe('a\nb\n');
  });

  it('lcs encuentra las líneas comunes en orden', () => {
    expect(lcs(['a', 'b', 'c', 'd'], ['a', 'c', 'x', 'd'])).toEqual([
      [0, 0],
      [2, 1],
      [3, 3],
    ]);
  });
});

describe('diferencias', () => {
  it('marca lo que se quitó y lo que se agregó', () => {
    expect(diferencias(['uno', 'dos', 'tres'], ['uno', 'DOS', 'tres', 'cuatro'])).toEqual([
      { tipo: ' ', texto: 'uno' },
      { tipo: '-', texto: 'dos' },
      { tipo: '+', texto: 'DOS' },
      { tipo: ' ', texto: 'tres' },
      { tipo: '+', texto: 'cuatro' },
    ]);
  });

  it('un archivo nuevo es todo agregado', () => {
    expect(diferencias([], ['a', 'b']).map((d) => d.tipo)).toEqual(['+', '+']);
  });
});

describe('combinar (diff3)', () => {
  const base = ['titulo', 'uno', 'dos', 'tres', 'fin'];

  it('cambios en líneas distintas se combinan sin conflicto', () => {
    const nuestro = ['titulo', 'UNO', 'dos', 'tres', 'fin'];
    const suyo = ['titulo', 'uno', 'dos', 'TRES', 'fin'];
    expect(combinar(base, nuestro, suyo)).toEqual({ lineas: ['titulo', 'UNO', 'dos', 'TRES', 'fin'], conflictos: 0 });
  });

  it('si solo cambió un lado, se toma ese', () => {
    const suyo = [...base, 'nueva'];
    expect(combinar(base, base, suyo).lineas).toEqual(suyo);
  });

  it('el mismo cambio en los dos lados no es conflicto', () => {
    const igual = ['titulo', 'UNO', 'dos', 'tres', 'fin'];
    expect(combinar(base, igual, igual)).toEqual({ lineas: igual, conflictos: 0 });
  });

  it('la misma línea cambiada distinto es un conflicto con marcas', () => {
    const r = combinar(base, ['titulo', 'uno', 'DOS mío', 'tres', 'fin'], ['titulo', 'uno', 'DOS suyo', 'tres', 'fin'], { nuestro: 'HEAD', suyo: 'colores' });
    expect(r.conflictos).toBe(1);
    expect(r.lineas).toEqual(['titulo', 'uno', '<<<<<<< HEAD', 'DOS mío', '=======', 'DOS suyo', '>>>>>>> colores', 'tres', 'fin']);
  });

  it('agregar al final en los dos lados, distinto, es conflicto', () => {
    const r = combinar(['a'], ['a', 'b'], ['a', 'c']);
    expect(r.conflictos).toBe(1);
  });

  it('archivo nuevo en un solo lado (base vacía)', () => {
    expect(combinar([], [], ['x', 'y']).lineas).toEqual(['x', 'y']);
  });
});
