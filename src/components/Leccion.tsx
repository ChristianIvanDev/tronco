import { Fragment } from 'react';
import type { SesionGit } from '../git/comandos';
import { LECCIONES, type Leccion as TipoLeccion } from '../lecciones/lecciones';

/** Muestra como código lo que va entre `comillas invertidas`. */
function Texto({ texto }: { texto: string }) {
  return (
    <>
      {texto.split('`').map((parte, k) => (
        <Fragment key={k}>{k % 2 ? <code>{parte}</code> : parte}</Fragment>
      ))}
    </>
  );
}

interface Props {
  leccion: TipoLeccion;
  sesion: SesionGit;
  completadas: Set<string>;
  onIr: (id: string) => void;
  onReiniciar: () => void;
}

export function Leccion({ leccion, sesion, completadas, onIr, onReiniciar }: Props) {
  const indice = LECCIONES.findIndex((l) => l.id === leccion.id);
  const hechos = leccion.objetivos.map((o) => o.cumplido(sesion));
  const terminada = hechos.every(Boolean);
  const siguiente = LECCIONES[indice + 1];

  return (
    <article className="leccion" aria-labelledby="t-leccion">
      <nav className="lecciones-nav" aria-label="Lecciones">
        <label htmlFor="elegir-leccion" className="visualmente-oculto">
          Lección
        </label>
        <select id="elegir-leccion" value={leccion.id} onChange={(e) => onIr(e.target.value)}>
          {LECCIONES.map((l, k) => (
            <option key={l.id} value={l.id}>
              {completadas.has(l.id) ? '✓ ' : ''}
              {k + 1}. {l.titulo}
            </option>
          ))}
        </select>
        <span className="progreso" role="img" aria-label={`${completadas.size} de ${LECCIONES.length} lecciones completadas`}>
          {LECCIONES.map((l) => (
            <span key={l.id} className={`punto ${completadas.has(l.id) ? 'hecho' : ''} ${l.id === leccion.id ? 'actual' : ''}`} />
          ))}
        </span>
      </nav>

      <p className="leccion-numero">
        Lección {indice + 1} de {LECCIONES.length}
      </p>
      <h1 id="t-leccion">{leccion.titulo}</h1>
      {leccion.explicacion.map((p, k) => (
        <p key={k} className="leccion-texto">
          <Texto texto={p} />
        </p>
      ))}

      <h2 className="objetivos-titulo">Objetivos</h2>
      <ol className="objetivos">
        {leccion.objetivos.map((o, k) => (
          <li key={o.texto} className={hechos[k] ? 'hecho' : ''}>
            <span className="marca" aria-hidden="true">
              {hechos[k] ? '✓' : k + 1}
            </span>
            <div>
              <span>
                {o.texto}
                <span className="visualmente-oculto">{hechos[k] ? ' (hecho)' : ' (pendiente)'}</span>
              </span>
              {!hechos[k] && (
                <details className="pista">
                  <summary>Pista</summary>
                  <Texto texto={o.pista} />
                </details>
              )}
            </div>
          </li>
        ))}
      </ol>

      <div aria-live="polite">
        {terminada && (
          <div className="terminada">
            <strong>¡Lección completada!</strong>
            <p>{leccion.cierre}</p>
            {siguiente ? (
              <button className="btn btn-primario" onClick={() => onIr(siguiente.id)}>
                Siguiente: {siguiente.titulo}
              </button>
            ) : (
              <p className="muted small">Terminaste el curso. La terminal sigue abierta para que practiques lo que quieras.</p>
            )}
          </div>
        )}
      </div>

      <div className="leccion-pie">
        <details className="solucion">
          <summary>Ver una solución</summary>
          <pre>{leccion.solucion.join('\n')}</pre>
        </details>
        <button className="btn btn-sm" onClick={onReiniciar}>
          Reiniciar lección
        </button>
      </div>
    </article>
  );
}
