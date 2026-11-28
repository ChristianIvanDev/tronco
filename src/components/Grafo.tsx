import { acomodar } from '../git/grafo';
import type { Repo } from '../git/repo';

const FILA = 34;
const CARRIL = 22;
const X0 = 16;
const Y0 = 18;
const COLORES = ['var(--carril-0)', 'var(--carril-1)', 'var(--carril-2)', 'var(--carril-3)'];
const color = (carril: number) => COLORES[carril % COLORES.length];

/** El grafo de commits, del más nuevo arriba, con ramas y HEAD; se redibuja con cada comando. */
export function Grafo({ repo }: { repo: Repo | null }) {
  if (!repo) return <p className="vacio">Todavía no hay repositorio. Empieza con <code>git init</code>.</p>;
  const g = acomodar(repo);
  if (!g.nodos.length) return <p className="vacio">El repositorio no tiene commits todavía.</p>;
  const ancho = X0 * 2 + Math.max(0, g.carriles - 1) * CARRIL;
  const x = (c: number) => X0 + c * CARRIL;
  const y = (f: number) => Y0 + f * FILA;

  return (
    <div className="grafo">
      <svg width={ancho} height={Y0 * 2 + (g.nodos.length - 1) * FILA} aria-hidden="true" className="grafo-svg">
        {g.aristas.map((a, k) => {
          const x1 = x(a.desde.carril);
          const y1 = y(a.desde.fila);
          const x2 = x(a.hasta.carril);
          const y2 = y(a.hasta.fila);
          // Las ramas bajan en curva hacia su padre en otro carril.
          const d = x1 === x2 ? `M${x1},${y1} L${x2},${y2}` : `M${x1},${y1} C${x1},${y1 + FILA * 0.8} ${x2},${y2 - FILA * 0.8} ${x2},${y2}`;
          return <path key={k} d={d} stroke={color(a.desde.carril === a.hasta.carril ? a.desde.carril : Math.max(a.desde.carril, a.hasta.carril))} strokeWidth="2.5" fill="none" />;
        })}
        {g.nodos.map((n) => (
          <circle key={n.id} cx={x(n.carril)} cy={y(n.fila)} r={n.head ? 7 : 5.5} fill={n.head ? 'var(--surface)' : color(n.carril)} stroke={color(n.carril)} strokeWidth={n.head ? 3.5 : 0} />
        ))}
      </svg>
      <ol className="grafo-lista" aria-label="Commits, del más nuevo al más viejo">
        {g.nodos.map((n) => (
          <li key={n.id} style={{ height: FILA }}>
            <code className="grafo-id">{n.id}</code>
            {n.head && <span className="chip chip-head">HEAD</span>}
            {n.ramas.map((rama) => (
              <span key={rama} className="chip">
                {rama}
              </span>
            ))}
            <span className="grafo-mensaje" title={n.mensaje}>
              {n.mensaje}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
