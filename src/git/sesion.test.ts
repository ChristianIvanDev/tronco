import { describe, expect, it } from 'vitest';
import { Sesion } from './sesion';

const texto = (s: Sesion, linea: string) =>
  s
    .ejecutar(linea)
    .salida.map((x) => x.texto)
    .join('\n');

describe('Sesion', () => {
  it('echo con > crea o reemplaza un archivo y con >> agrega', () => {
    const s = new Sesion();
    s.ejecutar('echo hola > notas.txt');
    expect(s.archivos.get('notas.txt')).toBe('hola\n');
    s.ejecutar('echo "segunda línea" >> notas.txt');
    expect(s.archivos.get('notas.txt')).toBe('hola\nsegunda línea\n');
    s.ejecutar('echo nuevo > notas.txt');
    expect(s.archivos.get('notas.txt')).toBe('nuevo\n');
  });

  it('cat muestra el contenido y avisa si no existe', () => {
    const s = new Sesion();
    s.ejecutar('echo uno > a.txt');
    s.ejecutar('echo dos >> a.txt');
    expect(texto(s, 'cat a.txt')).toBe('uno\ndos');
    expect(s.ejecutar('cat b.txt').salida[0].tono).toBe('error');
  });

  it('ls lista en orden; touch crea vacío; rm borra', () => {
    const s = new Sesion();
    s.ejecutar('touch zeta.txt alfa.txt');
    expect(texto(s, 'ls')).toBe('alfa.txt  zeta.txt');
    s.ejecutar('rm zeta.txt');
    expect(texto(s, 'ls')).toBe('alfa.txt');
    expect(s.archivos.get('alfa.txt')).toBe('');
  });

  it('touch no borra el contenido de un archivo que ya existe', () => {
    const s = new Sesion();
    s.ejecutar('echo hola > a.txt');
    s.ejecutar('touch a.txt');
    expect(s.archivos.get('a.txt')).toBe('hola\n');
  });

  it('rechaza nombres con carpetas o caracteres raros', () => {
    const s = new Sesion();
    expect(s.ejecutar('echo x > ../fuera.txt').salida[0].tono).toBe('error');
    expect(s.archivos.size).toBe(0);
  });

  it('clear pide limpiar la pantalla', () => {
    expect(new Sesion().ejecutar('clear').limpiar).toBe(true);
  });

  it('un comando desconocido sugiere help', () => {
    expect(texto(new Sesion(), 'dir')).toMatch(/help/);
  });

  it('las comillas sin cerrar dan un error claro', () => {
    expect(new Sesion().ejecutar('echo "hola').salida[0]).toEqual({ texto: 'Falta cerrar las comillas "', tono: 'error' });
  });
});
