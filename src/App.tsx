import { useEffect, useState } from 'react';
import { Archivos } from './components/Archivos';
import { Grafo } from './components/Grafo';
import { Leccion } from './components/Leccion';
import { Terminal } from './components/Terminal';
import { r } from './git/sesion';
import { LECCIONES, porId, sesionPara } from './lecciones/lecciones';

const CLAVE = 'tronco:completadas';

/** El progreso se guarda en este navegador; si no se puede (modo privado), se trabaja sin él. */
function leerProgreso(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(CLAVE) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

function guardarProgreso(s: Set<string>) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify([...s]));
  } catch {
    // Sin almacenamiento: el progreso dura lo que dure la pestaña.
  }
}

const leccionDelEnlace = () => porId(window.location.hash.replace(/^#\/?/, '')) ?? LECCIONES[0];

export function App() {
  const [leccion, setLeccion] = useState(leccionDelEnlace);
  const [sesion, setSesion] = useState(() => sesionPara(leccion));
  // Cambia cuando se reinicia, para que la terminal empiece en limpio.
  const [intento, setIntento] = useState(0);
  const [completadas, setCompletadas] = useState(leerProgreso);
  // Cada comando cambia la sesión por dentro; este contador hace que los paneles se redibujen.
  const [, setVersion] = useState(0);

  const empezar = (id: string) => {
    const l = porId(id) ?? LECCIONES[0];
    setLeccion(l);
    setSesion(sesionPara(l));
    setIntento((n) => n + 1);
    if (window.location.hash !== `#/${l.id}`) history.replaceState(null, '', `#/${l.id}`);
  };

  useEffect(() => {
    const cambio = () => empezar(leccionDelEnlace().id);
    window.addEventListener('hashchange', cambio);
    return () => window.removeEventListener('hashchange', cambio);
  }, []);

  const actualizar = () => {
    setVersion((v) => v + 1);
    if (!completadas.has(leccion.id) && leccion.objetivos.every((o) => o.cumplido(sesion))) {
      const nuevas = new Set(completadas).add(leccion.id);
      setCompletadas(nuevas);
      guardarProgreso(nuevas);
    }
  };

  const bienvenida = [
    r(`Lección: ${leccion.titulo}`, 'amarillo'),
    r(leccion.preparar.length ? 'El repositorio de esta lección ya está listo. Prueba con git status o git log --oneline.' : 'Carpeta vacía. Escribe help para ver los comandos.', 'tenue'),
  ];

  return (
    <div className="shell">
      <header className="topbar">
        <a className="brand" href="./">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="26" height="26" />
          <span>Tronco</span>
        </a>
        <span className="muted small tagline">Aprende Git en una terminal simulada</span>
      </header>
      <main className="curso">
        <Leccion leccion={leccion} sesion={sesion} completadas={completadas} onIr={empezar} onReiniciar={() => empezar(leccion.id)} />
        <div className="practica">
          <Terminal key={`${leccion.id}-${intento}`} sesion={sesion} bienvenida={bienvenida} onComando={actualizar} />
          <div className="paneles">
            <section className="panel" aria-labelledby="t-grafo">
              <h2 id="t-grafo">Historia</h2>
              <Grafo repo={sesion.repo} />
            </section>
            <section className="panel" aria-labelledby="t-archivos">
              <h2 id="t-archivos">Archivos</h2>
              <Archivos key={`${leccion.id}-${intento}`} sesion={sesion} onCambio={actualizar} />
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
