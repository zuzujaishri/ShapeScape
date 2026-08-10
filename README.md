# ShapeScape

A pentomino puzzle-adventure where you restore the Forest of Shapes, one
object at a time. Built with React + Vite + Tailwind CSS.

## Run locally

```bash
npm install
npm run dev
```

Then open the local URL Vite prints (usually http://localhost:5173).

## Build for production

```bash
npm run build
```

This produces a static site in `dist/`. You can preview it locally with:

```bash
npm run preview
```

## Deploy on Render

Render needs to know this is a **Static Site**, not a Web Service — there's
no server here, just a bundle of HTML/CSS/JS that Vite builds.

1. Push this project to a GitHub repo (root of the repo should contain
   `package.json`, `index.html`, `src/`, etc. — not nested in a subfolder).
2. In the Render dashboard: **New +** → **Static Site**.
3. Connect the repo.
4. Set:
   - **Build Command:** `npm install && npm run build`
   - **Publish Directory:** `dist`
5. Deploy.

A 404 right after deploying almost always means one of these:

- The service was created as a **Web Service** instead of a **Static Site**
  (a Web Service expects a server process to bind to a port — a static
  Vite bundle has no server, so it never starts and Render can't serve
  anything).
- The **Publish Directory** doesn't match Vite's output folder. Vite
  outputs to `dist/` by default — if Render is set to `build/` or `public/`
  it will find nothing there.
- `package.json` isn't at the **repo root** (e.g. it's nested inside a
  `shapescape/` subfolder in the repo) — Render runs the build command
  from the root by default, so it needs to find `package.json` there,
  or you need to set a **Root Directory** in the Render settings to point
  at the subfolder.
- The build failed silently — check the **Logs** tab on the Render
  service; if `npm run build` errored, nothing gets published and the
  live URL 404s.

## Tech

- React 18
- Vite 5
- Tailwind CSS 3
- lucide-react (icons)
- tone (sound effects)
