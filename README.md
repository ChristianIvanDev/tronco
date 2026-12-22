<img src="public/favicon.svg" width="72" height="72" alt="">

# Tronco

**Curso interactivo de Git en español.** Una terminal simulada en el navegador, siete lecciones con objetivos que se comprueban solos y un grafo de commits que se dibuja mientras escribes. No hay nada que instalar y nada sale de tu navegador.

🔗 **Probar:** https://christianivandev.github.io/tronco/

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/conflicto-oscuro.png">
  <img alt="Lección de conflictos: la terminal muestra el conflicto al fusionar, la historia dibuja las dos ramas y el archivo en conflicto aparece listo para editarse" src="docs/conflicto-claro.png">
</picture>

## Las lecciones

1. **Tu primer repositorio:** `git init`, `add` y `commit`.
2. **El área de stage:** el paso entre la carpeta y la historia, con `git diff` y `git diff --staged`.
3. **Viajar por la historia:** `git log --oneline`, `git checkout <id>` y la HEAD desacoplada.
4. **Ramas:** `git switch -c` y dos líneas de trabajo que salen del mismo commit.
5. **Fusionar ramas:** el avance rápido y el commit de fusión.
6. **Resolver un conflicto:** las marcas `<<<<<<<`, editar el archivo, `git add` y `git merge --abort`.
7. **Deshacer cambios:** `git restore` y `git restore --staged`.

En cada lección:
- se prepara un repositorio de partida;
- los objetivos se revisan contra el estado de Git después de cada comando;
- cada objetivo tiene una pista y hay una solución para consultar;
- el progreso se guarda en el navegador y cada lección tiene su enlace.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/fusion-oscuro.png">
  <img alt="Lección de fusiones completada: un avance rápido y un commit de fusión, con el grafo uniendo las dos ramas" src="docs/fusion-claro.png">
</picture>

## Qué entiende la terminal

| Git | Terminal |
| --- | --- |
| `init` · `status` · `add` (también `.` y borrados) | `ls` · `cat` · `echo texto > archivo` (y `>>`) |
| `commit -m` y `commit -am` | `touch` · `rm` · `pwd` · `clear` · `help` |
| `log` y `log --oneline` | Historial con ↑ ↓ |
| `diff` y `diff --staged` | Autocompletado con Tab |
| `restore` y `restore --staged` | Ctrl+L para limpiar |
| `branch` (crear, listar, `-d`, `-D`) | |
| `switch` y `switch -c` | |
| `checkout` a una rama o a un commit | |
| `merge` y `merge --abort` | |

Los mensajes imitan los de Git en español, para que lo aprendido sirva igual en una terminal de verdad.

<img alt="Tronco en el teléfono: la primera lección completada" src="docs/movil.png" width="300">

## Cómo está hecho

- **Un Git en memoria con las mismas ideas que el real.**
  - La carpeta de trabajo y el índice (la foto completa del siguiente commit).
  - Commits con su foto y sus padres, y ramas que solo son nombres que apuntan a un commit.
  - `HEAD`, que dice dónde estás.
  - `status` compara las tres fotos: el último commit, el índice y la carpeta.
- **Cambiar de rama como Git.** `switch` y `checkout` cambian los archivos a los de la otra rama, y se niegan si un cambio sin confirmar se perdería.
- **Fusiones de verdad.**
  - Si se puede, `merge` hace un avance rápido.
  - Si no, combina línea por línea desde el ancestro común con una combinación de tres vías (diff3) sobre la subsecuencia común más larga. Dos ramas que tocan líneas distintas del mismo archivo se fusionan sin conflicto; si tocan la misma línea, quedan las marcas de Git y la fusión espera `git add` y `git commit`.
- **Un intérprete de shell pequeño** que respeta comillas, escapes y la redirección a archivos.
- **El grafo** acomoda los commits en carriles como `git log --graph` y se dibuja en SVG.
- **Lecciones verificables.** Los objetivos son funciones sobre el estado del repositorio, y las pruebas ejecutan la solución de cada lección para comprobar que los cumple todos.

**Pruebas (Vitest):** 78. Cubren:
- el intérprete y los archivos;
- `status`, `add` y `commit`;
- ramas, avance rápido, fusión de tres vías, conflictos y `--abort`;
- `diff` y `restore`;
- la combinación diff3;
- el acomodo del grafo y el autocompletado;
- las siete lecciones.

## Desarrollo

```bash
npm install
npm run dev
npm test
npm run build
npm run screenshots   # con el servidor de desarrollo encendido
```

React 18, TypeScript estricto y Vite; el Git simulado no depende de React. Se publica en GitHub Pages con GitHub Actions.

---

Hecho por [Christian Ivan Espinoza Gaytan](https://github.com/ChristianIvanDev). Licencia MIT.
