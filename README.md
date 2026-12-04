# `// Don Pedro` — Poemario & Rincón Literario

Sitio web literario y antología interactiva dedicada exclusivamente a **Don Pedro**, integrando sus **77 poemas íntegros**, sus **49 canciones asociadas**, sus 3 atmósferas de lectura y sus hábitos reales de escritura (2024–2026).

---

## Cómo abrir el sitio

1. **Uso inmediato local (sin instalar nada):**
   Abre directamente `index.html` con doble clic en cualquier navegador moderno (Chrome, Edge, Firefox, Brave), o ejecuta `Iniciar_Poemario.bat` si deseas levantar un servidor local con video embebido de YouTube.
2. **Publicación web:**
   Sube el contenido de esta carpeta a cualquier alojamiento estático (como GitHub Pages o Netlify).

---

## Estructura del proyecto

- `index.html` — Estructura principal del poemario, sala sonora, bitácora, retrato del autor y lector inmersivo.
- `css/styles.css` — Sistema visual con 3 atmósferas inspiradas en su obra:
  - **☾ Noche Lunar:** Cielo estrellado nocturno, acentos verde salvia (`#78b865`) y destellos miel/lunar.
  - **🌧 Lluvia & Té:** Inspirada en sus versos nocturnos escritos bajo la lluvia.
  - **☀ Cuaderno & Sol de Ica:** Modo lectura cálido sobre papel pergamino en homenaje a sus libretas a lápiz y a Ica.
- `js/poems-1.js` y `js/poems-2.js` — Base de datos completa con las **77 obras**, fechas reales de escritura (`writtenAt`) y publicación, categorías, notas de autor, diálogos con lectores e IDs de YouTube.
- `js/app.js` — Buscador sin tildes, 6 constelaciones curadas, oráculo según estado de ánimo, analizador de sílabas poéticas (con sinalefa y ley del acento final), sintetizador ambiental Web Audio (*Piano & Lluvia*) y exportador de **Postales PNG (1080×1350)** para compartir en Instagram o WhatsApp.

---

## Cómo agregar tu poema #78

Abre `js/poems-1.js` y añade un nuevo objeto al inicio del arreglo `window.POEMS_PART_1`:

```js
{
  id: 850000,
  title: "// TÍTULO DE TU NUEVO POEMA",
  url: "https://www.poemas-del-alma.com/blog/...",
  publishedDate: "25 de noviembre de 2026",
  writtenAt: "November 25, 2026 – 02:15 hrs",
  category: "Reflexión",
  is18Plus: false,
  youtubeId: null, // o el ID de YouTube, ej. "h3nRDLR2dkE"
  views: 1,
  likes: 1,
  favoritesCount: 0,
  commentsCount: 0,
  authorNote: "Nota opcional al pie del poema.",
  fullText: `Primera estrofa aquí...\n\nSegunda estrofa aquí...`,
  featuredComments: []
}
```
El contador de obras, el índice numerado, el buscador y la nube de léxico se actualizarán automáticamente.
