import { useMemo, useState } from 'react';
import { Archivos } from './components/Archivos';
import { Grafo } from './components/Grafo';
import { Terminal } from './components/Terminal';
import { SesionGit } from './git/comandos';
import { r } from './git/sesion';

const BIENVENIDA = [r('Bienvenido a Tronco: una terminal con Git que vive en tu navegador.', 'amarillo'), r('Escribe help para ver los comandos, o empieza con: git init', 'tenue')];

export function App() {
  const sesion = useMemo(() => new SesionGit(), []);
  // Cada comando cambia la sesión por dentro; este contador hace que los paneles se redibujen.
  const [, setVersion] = useState(0);
  const actualizar = () => setVersion((v) => v + 1);

  return (
    <div className="shell">
      <header className="topbar">
        <a className="brand" href="./">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="26" height="26" />
          <span>Tronco</span>
        </a>
        <span className="muted small tagline">Aprende Git en una terminal simulada</span>
      </header>
      <main className="espacio">
        <Terminal sesion={sesion} bienvenida={BIENVENIDA} onComando={actualizar} />
        <aside className="paneles">
          <section className="panel" aria-labelledby="t-grafo">
            <h2 id="t-grafo">Historia</h2>
            <Grafo repo={sesion.repo} />
          </section>
          <section className="panel" aria-labelledby="t-archivos">
            <h2 id="t-archivos">Archivos</h2>
            <Archivos sesion={sesion} onCambio={actualizar} />
          </section>
        </aside>
      </main>
    </div>
  );
}
