import { useState } from 'react';
import { cambios, type SesionGit } from '../git/comandos';

type Estado = 'limpio' | 'preparado' | 'modificado' | 'nuevo' | 'conflicto' | 'parcial';

const ETIQUETA: Record<Estado, string> = {
  limpio: 'confirmado',
  preparado: 'en stage',
  modificado: 'modificado',
  nuevo: 'sin seguimiento',
  conflicto: 'en conflicto',
  parcial: 'stage + cambios',
};

interface Props {
  sesion: SesionGit;
  /** Se llama al guardar un archivo editado, para que los demás paneles se actualicen. */
  onCambio: () => void;
}

/** Los archivos de la carpeta de trabajo con su estado para Git; el elegido se puede editar. */
export function Archivos({ sesion, onCambio }: Props) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const [borrador, setBorrador] = useState('');
  /** Contenido del archivo cuando se empezó a editar: si cambia desde la terminal y no hay ediciones, se sigue. */
  const [base, setBase] = useState('');
  const nombres = [...sesion.archivos.keys()].sort();
  if (!nombres.length) return <p className="vacio">La carpeta está vacía. Crea un archivo con <code>echo hola &gt; notas.txt</code>.</p>;

  const repo = sesion.repo;
  const c = repo ? cambios(repo, sesion.archivos) : null;
  const estado = (f: string): Estado => {
    if (!repo || !c) return 'nuevo';
    if (repo.fusion?.conflictos.has(f)) return 'conflicto';
    if (c.sinSeguimiento.includes(f)) return 'nuevo';
    const prep = c.preparados.some((x) => x.archivo === f);
    const mod = c.sinPreparar.some((x) => x.archivo === f);
    return prep && mod ? 'parcial' : prep ? 'preparado' : mod ? 'modificado' : 'limpio';
  };
  const elegido = abierto && sesion.archivos.has(abierto) ? abierto : null;
  const original = elegido ? sesion.archivos.get(elegido)! : '';
  if (elegido && borrador === base && original !== base) {
    setBase(original);
    setBorrador(original);
  }

  const abrir = (f: string) => {
    if (elegido === f) return setAbierto(null);
    setAbierto(f);
    setBorrador(sesion.archivos.get(f) ?? '');
    setBase(sesion.archivos.get(f) ?? '');
  };
  const guardar = () => {
    if (!elegido) return;
    const texto = borrador.endsWith('\n') || borrador === '' ? borrador : borrador + '\n';
    sesion.archivos.set(elegido, texto);
    setBorrador(texto);
    setBase(texto);
    onCambio();
  };

  return (
    <div className="archivos">
      <ul>
        {nombres.map((f) => {
          const e = estado(f);
          return (
            <li key={f}>
              <button className={`archivo ${elegido === f ? 'abierto' : ''}`} onClick={() => abrir(f)} aria-expanded={elegido === f}>
                <span className="archivo-nombre">{f}</span>
                <span className={`estado estado-${e}`}>{ETIQUETA[e]}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {elegido && (
        <div className="editor">
          <label htmlFor="editor-archivo" className="visualmente-oculto">
            Contenido de {elegido}
          </label>
          <textarea id="editor-archivo" value={borrador} onChange={(e) => setBorrador(e.target.value)} spellCheck={false} rows={Math.min(12, Math.max(3, borrador.split('\n').length))} />
          <div className="editor-acciones">
            <button className="btn btn-primario btn-sm" onClick={guardar} disabled={borrador === original}>
              Guardar
            </button>
            <button className="btn btn-sm" onClick={() => setBorrador(original)} disabled={borrador === original}>
              Deshacer
            </button>
            <span className="muted small">Guardar cambia el archivo en la carpeta; luego usa git add.</span>
          </div>
        </div>
      )}
    </div>
  );
}
