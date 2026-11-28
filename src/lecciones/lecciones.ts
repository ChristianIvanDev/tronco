import { cambios, SesionGit } from '../git/comandos';

/**
 * Las lecciones del curso. Cada una prepara un repositorio de partida, explica una idea y pone
 * objetivos que se comprueban solos contra el estado de Git después de cada comando.
 */
export interface Objetivo {
  texto: string;
  pista: string;
  cumplido: (s: SesionGit) => boolean;
}

export interface Leccion {
  id: string;
  titulo: string;
  /** Párrafos de la explicación; el texto entre `comillas invertidas` se muestra como código. */
  explicacion: string[];
  /** Comandos que dejan el repositorio listo para la lección (no se ven en la terminal). */
  preparar: string[];
  objetivos: Objetivo[];
  /** Lo que conviene recordar al terminar. */
  cierre: string;
  /** Una forma de resolverla; se puede consultar y las pruebas la usan. */
  solucion: string[];
}

const usado = (s: SesionGit, patron: RegExp) => s.historial.some((l) => patron.test(l));
const numCommits = (s: SesionGit) => s.repo?.commits.size ?? 0;
/** Posición en el historial del checkout al commit raíz (el primero), o -1. */
const checkoutRaiz = (s: SesionGit) => {
  const raiz = [...(s.repo?.commits.values() ?? [])].find((c) => c.padres.length === 0);
  return s.historial.findIndex((l) => {
    const m = /^git checkout ([0-9a-f]{4,})/.exec(l);
    return !!m && !!raiz && raiz.id.startsWith(m[1]);
  });
};
const fusiones = (s: SesionGit) => [...(s.repo?.commits.values() ?? [])].filter((c) => c.padres.length > 1).length;

/** Prepara una sesión nueva con el punto de partida de la lección. */
export function sesionPara(l: Leccion): SesionGit {
  const s = new SesionGit();
  for (const linea of l.preparar) s.ejecutar(linea);
  s.historial.length = 0;
  return s;
}

const commit = (archivo: string, texto: string, mensaje: string, modo: '>' | '>>' = '>') => [`echo "${texto}" ${modo} ${archivo}`, 'git add .', `git commit -m "${mensaje}"`];

export const LECCIONES: Leccion[] = [
  {
    id: 'primer-repo',
    titulo: 'Tu primer repositorio',
    explicacion: [
      'Git guarda la historia de un proyecto en una carpeta oculta llamada `.git`. Para empezar a usarlo en una carpeta se escribe `git init`.',
      'Guardar un cambio en Git es un proceso de dos pasos: primero se elige qué guardar con `git add` y luego se guarda con `git commit -m "mensaje"`. Cada commit es una foto del proyecto con una descripción.',
      'Crea un archivo con `echo hola > notas.txt` y usa `git status` en cualquier momento para ver qué está pasando.',
    ],
    preparar: [],
    objetivos: [
      { texto: 'Crea el repositorio', pista: 'Escribe: git init', cumplido: (s) => s.repo !== null },
      { texto: 'Crea un archivo', pista: 'Por ejemplo: echo "Mis notas" > notas.txt', cumplido: (s) => s.archivos.size > 0 },
      { texto: 'Prepáralo para el commit', pista: 'git add notas.txt (o git add . para todos)', cumplido: (s) => (s.repo?.indice.size ?? 0) > 0 || numCommits(s) > 0 },
      { texto: 'Haz tu primer commit', pista: 'git commit -m "Primer commit"', cumplido: (s) => numCommits(s) > 0 },
    ],
    cierre: 'Ya tienes historia: un commit raíz. Todo lo demás en Git parte de aquí.',
    solucion: ['git init', 'echo "Mis notas" > notas.txt', 'git add notas.txt', 'git commit -m "Primer commit"'],
  },
  {
    id: 'stage',
    titulo: 'El área de stage',
    explicacion: [
      'Entre tu carpeta y la historia hay un paso intermedio: el área de stage (o índice). Ahí pones lo que irá en el próximo commit, así puedes guardar solo una parte de lo que cambiaste.',
      '`git diff` muestra lo que cambiaste y aún no preparas; `git diff --staged` muestra lo que ya está preparado. Las líneas con `+` se agregaron y las que tienen `-` se quitaron.',
      'El repositorio ya tiene un commit con `lista.txt`. Agrégale algo y sigue el cambio de la carpeta al stage y del stage a la historia.',
    ],
    preparar: ['git init', ...commit('lista.txt', 'tortillas', 'Lista del súper')],
    objetivos: [
      { texto: 'Cambia lista.txt', pista: 'echo frijoles >> lista.txt (>> agrega al final)', cumplido: (s) => s.archivos.get('lista.txt') !== s.repo!.arbolActual().get('lista.txt') || numCommits(s) > 1 },
      { texto: 'Mira el cambio con git diff', pista: 'Escribe: git diff', cumplido: (s) => usado(s, /^git diff(\s|$)(?!.*--staged)/) },
      { texto: 'Prepara el cambio', pista: 'git add lista.txt', cumplido: (s) => cambios(s.repo!, s.archivos).preparados.length > 0 || numCommits(s) > 1 },
      { texto: 'Revisa lo preparado con git diff --staged', pista: 'Escribe: git diff --staged', cumplido: (s) => usado(s, /^git diff .*(--staged|--cached)/) },
      { texto: 'Guárdalo en un commit', pista: 'git commit -m "Agrego frijoles"', cumplido: (s) => numCommits(s) > 1 },
    ],
    cierre: 'Carpeta → stage → commit. git status y git diff te dicen siempre en qué paso está cada cambio.',
    solucion: ['echo frijoles >> lista.txt', 'git diff', 'git add lista.txt', 'git diff --staged', 'git commit -m "Agrego frijoles"'],
  },
  {
    id: 'historia',
    titulo: 'Viajar por la historia',
    explicacion: [
      '`git log` muestra los commits del más nuevo al más viejo; con `--oneline` cabe cada uno en una línea. Los siete caracteres de la izquierda identifican al commit.',
      'Con `git checkout <id>` puedes ver el proyecto tal como estaba en ese commit. Git te avisa que quedaste en «HEAD desacoplada»: estás mirando el pasado, no en una rama.',
      'Para volver al presente, cambia de nuevo a la rama con `git switch main`.',
    ],
    preparar: ['git init', ...commit('cuento.txt', 'Había una vez', 'Inicio del cuento'), ...commit('cuento.txt', 'un dragón', 'Aparece el dragón', '>>'), ...commit('cuento.txt', 'y vivieron felices', 'Final', '>>')],
    objetivos: [
      { texto: 'Mira la historia en una línea por commit', pista: 'git log --oneline', cumplido: (s) => usado(s, /^git log .*--oneline/) },
      { texto: 'Viaja al primer commit', pista: 'Copia el identificador del commit de hasta abajo en git log y usa: git checkout <id>', cumplido: (s) => checkoutRaiz(s) >= 0 },
      {
        texto: 'Lee cómo empezaba el cuento',
        pista: 'cat cuento.txt',
        cumplido: (s) => checkoutRaiz(s) >= 0 && s.historial.some((l, k) => k > checkoutRaiz(s) && /^cat cuento\.txt/.test(l)),
      },
      { texto: 'Vuelve al presente', pista: 'git switch main', cumplido: (s) => checkoutRaiz(s) >= 0 && s.repo!.ramaActual() === 'main' },
    ],
    cierre: 'Cada commit es una foto completa: puedes volver a cualquiera sin perder nada de los demás.',
    solucion: ['git log --oneline', 'git checkout <id del primer commit>', 'cat cuento.txt', 'git switch main'],
  },
  {
    id: 'ramas',
    titulo: 'Ramas',
    explicacion: [
      'Una rama es una línea de trabajo independiente. Por dentro solo es un nombre que apunta a un commit, por eso crearla es instantáneo.',
      '`git switch -c idea` crea la rama `idea` y te cambia a ella. Lo que confirmes ahí no toca a `main` hasta que lo fusiones.',
      'Prueba una idea en su propia rama y luego regresa a `main`: verás que ahí el archivo sigue como estaba. Mira cómo se separan las líneas en el panel de historia.',
    ],
    preparar: ['git init', ...commit('menu.txt', 'tacos', 'Menú inicial')],
    objetivos: [
      { texto: 'Crea la rama idea y cámbiate a ella', pista: 'git switch -c idea', cumplido: (s) => s.repo!.ramas.has('idea') && (s.repo!.ramaActual() === 'idea' || usado(s, /^git (switch|checkout) (-c|-b) idea/)) },
      {
        texto: 'Haz un commit en la rama idea',
        pista: 'echo pozole >> menu.txt, luego git commit -am "Agrego pozole"',
        cumplido: (s) => !!s.repo!.ramas.get('idea') && s.repo!.ramas.get('idea') !== s.repo!.ramas.get('main') && !s.repo!.esAncestro(s.repo!.ramas.get('idea')!, s.repo!.ramas.get('main')!),
      },
      { texto: 'Regresa a main', pista: 'git switch main', cumplido: (s) => s.repo!.ramaActual() === 'main' && usado(s, /^git (switch|checkout) main/) },
      { texto: 'Haz un commit en main también', pista: 'echo agua >> menu.txt, luego git commit -am "Agrego agua"', cumplido: (s) => {
          const idea = s.repo!.ramas.get('idea');
          return !!idea && numCommits(s) >= 3 && !s.repo!.esAncestro(s.repo!.ramas.get('main')!, idea);
        },
      },
    ],
    cierre: 'Dos ramas, dos historias que salen del mismo commit. En la siguiente lección se juntan.',
    solucion: ['git switch -c idea', 'echo pozole >> menu.txt', 'git commit -am "Agrego pozole"', 'git switch main', 'echo agua > bebidas.txt', 'git add .', 'git commit -m "Agrego bebidas"'],
  },
  {
    id: 'fusionar',
    titulo: 'Fusionar ramas',
    explicacion: [
      '`git merge <rama>` trae a tu rama actual el trabajo de otra. Si tu rama no avanzó desde que se separaron, Git solo la mueve hacia adelante: es un avance rápido (fast-forward).',
      'Si las dos avanzaron, Git combina los cambios línea por línea desde el commit donde se separaron y crea un commit de fusión con dos padres.',
      'Aquí hay dos ramas listas: `postre` se fusiona con avance rápido; después `bebida` necesita un commit de fusión.',
    ],
    preparar: [
      'git init',
      ...commit('comida.txt', 'arroz', 'Comida base'),
      'git switch -c postre',
      ...commit('postre.txt', 'flan', 'Agrego flan'),
      'git switch main',
      'git switch -c bebida',
      ...commit('bebida.txt', 'horchata', 'Agrego horchata'),
      'git switch main',
    ],
    objetivos: [
      { texto: 'Fusiona postre en main (avance rápido)', pista: 'Estando en main: git merge postre', cumplido: (s) => s.repo!.esAncestro(s.repo!.ramas.get('postre')!, s.repo!.ramas.get('main')!) },
      { texto: 'Fusiona bebida en main (commit de fusión)', pista: 'git merge bebida', cumplido: (s) => fusiones(s) > 0 },
      { texto: 'Mira la historia', pista: 'git log --oneline o el panel de historia', cumplido: (s) => fusiones(s) > 0 && usado(s, /^git log/) },
    ],
    cierre: 'Avance rápido cuando no hay nada que combinar; commit de fusión cuando las dos ramas avanzaron.',
    solucion: ['git merge postre', 'git merge bebida', 'git log --oneline'],
  },
  {
    id: 'conflictos',
    titulo: 'Resolver un conflicto',
    explicacion: [
      'Si dos ramas cambian la misma línea de forma distinta, Git no puede adivinar cuál dejar: hay un conflicto. Te deja las dos versiones en el archivo, entre las marcas `<<<<<<<`, `=======` y `>>>>>>>`.',
      'Para resolverlo, edita el archivo: deja lo que quieras (una versión, la otra o una mezcla) y borra las marcas. Luego `git add` para marcarlo como resuelto y `git commit` para terminar la fusión.',
      'Puedes editar el archivo en el panel de archivos. Si te arrepientes a la mitad, `git merge --abort` deja todo como estaba.',
    ],
    preparar: ['git init', ...commit('invitacion.txt', 'Fiesta el sábado', 'Invitación'), 'git switch -c cambio', ...commit('invitacion.txt', 'Fiesta el domingo', 'Mejor el domingo'), 'git switch main', ...commit('invitacion.txt', 'Fiesta el viernes', 'Mejor el viernes')],
    objetivos: [
      { texto: 'Intenta fusionar la rama cambio', pista: 'git merge cambio', cumplido: (s) => s.repo!.fusion !== null || fusiones(s) > 0 },
      { texto: 'Deja el archivo sin marcas de conflicto', pista: 'Edita invitacion.txt en el panel de archivos o con: echo "Fiesta el domingo" > invitacion.txt', cumplido: (s) => (s.repo!.fusion !== null || fusiones(s) > 0) && !(s.archivos.get('invitacion.txt') ?? '').includes('<<<<<<<') },
      { texto: 'Márcalo como resuelto', pista: 'git add invitacion.txt', cumplido: (s) => (s.repo!.fusion !== null && s.repo!.fusion.conflictos.size === 0) || fusiones(s) > 0 },
      { texto: 'Termina la fusión con un commit', pista: 'git commit -m "Fiesta el domingo"', cumplido: (s) => fusiones(s) > 0 },
    ],
    cierre: 'Un conflicto no es un error: es Git preguntándote qué quieres. Tú decides y él lo guarda.',
    solucion: ['git merge cambio', 'echo "Fiesta el domingo" > invitacion.txt', 'git add invitacion.txt', 'git commit -m "Fiesta el domingo"'],
  },
  {
    id: 'deshacer',
    titulo: 'Deshacer cambios',
    explicacion: [
      'No todo cambio merece un commit. `git restore <archivo>` descarta lo que cambiaste en la carpeta y deja el archivo como en el stage (o el último commit).',
      'Si ya preparaste algo por error, `git restore --staged <archivo>` lo saca del stage sin perder tu cambio en la carpeta.',
      'Aquí `datos.txt` tiene un cambio que no quieres, y `secreto.txt` quedó preparado por accidente.',
    ],
    preparar: ['git init', ...commit('datos.txt', 'versión buena', 'Datos'), 'echo "versión rota" > datos.txt', 'echo "contraseña" > secreto.txt', 'git add secreto.txt'],
    objetivos: [
      { texto: 'Revisa la situación', pista: 'git status', cumplido: (s) => usado(s, /^git status/) },
      { texto: 'Descarta el cambio de datos.txt', pista: 'git restore datos.txt', cumplido: (s) => s.archivos.get('datos.txt') === 'versión buena\n' },
      { texto: 'Saca secreto.txt del stage', pista: 'git restore --staged secreto.txt', cumplido: (s) => !s.repo!.indice.has('secreto.txt') },
    ],
    cierre: 'git restore arregla la carpeta; con --staged arregla el stage. git status siempre te dice cuál usar.',
    solucion: ['git status', 'git restore datos.txt', 'git restore --staged secreto.txt'],
  },
];

export const porId = (id: string) => LECCIONES.find((l) => l.id === id);
