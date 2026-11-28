import { describe, expect, it } from 'vitest';
import { analizar, ErrorLinea } from './parser';

describe('analizar', () => {
  it('separa por espacios', () => {
    expect(analizar('git add  notas.txt')).toEqual({ args: ['git', 'add', 'notas.txt'] });
  });

  it('respeta las comillas dobles y simples', () => {
    expect(analizar('git commit -m "Primer commit"').args).toEqual(['git', 'commit', '-m', 'Primer commit']);
    expect(analizar("echo 'hola mundo'").args).toEqual(['echo', 'hola mundo']);
  });

  it('acepta comillas escapadas dentro de comillas dobles', () => {
    expect(analizar('echo "dijo \\"hola\\""').args).toEqual(['echo', 'dijo "hola"']);
  });

  it('un argumento vacío entre comillas cuenta', () => {
    expect(analizar('git commit -m ""').args).toEqual(['git', 'commit', '-m', '']);
  });

  it('reconoce la redirección a un archivo', () => {
    expect(analizar('echo hola > notas.txt')).toEqual({ args: ['echo', 'hola'], redireccion: { modo: '>', archivo: 'notas.txt' } });
    expect(analizar('echo otra línea >> notas.txt').redireccion).toEqual({ modo: '>>', archivo: 'notas.txt' });
    expect(analizar('echo hola>notas.txt').redireccion?.archivo).toBe('notas.txt');
  });

  it('un > entre comillas es texto', () => {
    expect(analizar('echo "a > b"')).toEqual({ args: ['echo', 'a > b'] });
  });

  it('avisa de comillas sin cerrar o redirección sin archivo', () => {
    expect(() => analizar('echo "hola')).toThrow(ErrorLinea);
    expect(() => analizar('echo hola >')).toThrow(/Falta el nombre/);
  });

  it('una línea vacía no tiene argumentos', () => {
    expect(analizar('   ').args).toEqual([]);
  });
});
