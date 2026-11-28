import { useEffect, useRef, useState } from 'react';
import type { SesionGit } from '../git/comandos';
import { completar } from '../git/completar';
import type { Renglon } from '../git/sesion';

interface Entrada {
  id: number;
  prompt?: string;
  comando?: string;
  salida: Renglon[];
}

interface Props {
  sesion: SesionGit;
  /** Se llama después de cada comando, con la línea que se ejecutó. */
  onComando: (linea: string) => void;
  /** Texto de bienvenida al abrir la terminal. */
  bienvenida: Renglon[];
}

let siguiente = 1;

/** El prompt muestra la rama actual, como las terminales configuradas para Git. */
function prompt(s: SesionGit): string {
  const repo = s.repo;
  const rama = repo ? (repo.ramaActual() ?? repo.commitActual()?.id ?? '') : '';
  return `estudiante@tronco ~/proyecto${rama ? ` (${rama})` : ''} $`;
}

const FIJO = 'estudiante@tronco ~/proyecto';

/** En pantallas chicas se oculta la parte fija del prompt y queda solo la rama. */
function Prompt({ texto }: { texto: string }) {
  return (
    <>
      <span className="prompt-largo">{FIJO} </span>
      {texto.slice(FIJO.length).trimStart()}
    </>
  );
}

export function Terminal({ sesion, onComando, bienvenida }: Props) {
  const [entradas, setEntradas] = useState<Entrada[]>(() => [{ id: siguiente++, salida: bienvenida }]);
  const [linea, setLinea] = useState('');
  const historial = useRef<string[]>([]);
  const posicion = useRef(0);
  const entrada = useRef<HTMLInputElement>(null);
  const final = useRef<HTMLDivElement>(null);

  useEffect(() => {
    final.current?.scrollIntoView({ block: 'end' });
  }, [entradas]);

  const ejecutar = () => {
    const texto = linea;
    const p = prompt(sesion);
    const r = sesion.ejecutar(texto);
    if (texto.trim()) historial.current.push(texto);
    posicion.current = historial.current.length;
    setLinea('');
    if (r.limpiar) setEntradas([]);
    else setEntradas((e) => [...e, { id: siguiente++, prompt: p, comando: texto, salida: r.salida }]);
    onComando(texto);
  };

  const tecla = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      ejecutar();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const h = historial.current;
      posicion.current = Math.max(0, Math.min(h.length, posicion.current + (e.key === 'ArrowUp' ? -1 : 1)));
      setLinea(h[posicion.current] ?? '');
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const c = completar(linea, sesion);
      setLinea(c.linea);
      if (c.opciones.length) setEntradas((x) => [...x, { id: siguiente++, prompt: prompt(sesion), comando: linea, salida: [{ texto: c.opciones.join('  '), tono: 'tenue' }] }]);
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      setEntradas([]);
    }
  };

  return (
    <section className="terminal" aria-label="Terminal" onClick={() => entrada.current?.focus()}>
      <div className="terminal-barra" aria-hidden="true">
        <span />
        <span />
        <span />
        <em>terminal</em>
      </div>
      <div className="terminal-cuerpo" role="log" aria-live="polite">
        {entradas.map((e) => (
          <div key={e.id} className="bloque">
            {e.comando !== undefined && (
              <div className="linea-pasada">
                <span className="prompt">
                  <Prompt texto={e.prompt!} />
                </span>{' '}
                {e.comando}
              </div>
            )}
            {e.salida.map((s, k) => (
              <div key={k} className={`salida tono-${s.tono ?? 'normal'}`}>
                {s.texto || ' '}
              </div>
            ))}
          </div>
        ))}
        <div className="linea-entrada" ref={final}>
          <label htmlFor="comando" className="prompt">
            <Prompt texto={prompt(sesion)} />
          </label>{' '}
          <input
            id="comando"
            ref={entrada}
            value={linea}
            onChange={(e) => setLinea(e.target.value)}
            onKeyDown={tecla}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            aria-describedby="ayuda-terminal"
          />
        </div>
      </div>
      <p id="ayuda-terminal" className="terminal-ayuda">
        Enter ejecuta · ↑ ↓ historial · Tab completa · help para ver los comandos
      </p>
    </section>
  );
}
