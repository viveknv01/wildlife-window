# Wildlife Window — environment prototype

A lightweight, responsive JavaScript recreation of the supplied animal-free UI concept.

## Run
Open `index.html` directly in a modern browser. Alternatively, from the project folder run `python -m http.server 8000` and visit `http://localhost:8000`, or use VS Code Live Server. No npm install, framework, external API, or network is required. All dependencies are local. For GitHub Pages, publish the folder contents at the repository root.

## Structure
- `index.html`: semantic UI and inline SVG button icons
- `styles.css`: responsive design, glass panels, wood frame and layout
- `app.js`: Canvas 2D environment renderer, localized wind deformation, water refraction, light particles, resize and reduced-motion handling
- `assets/forest.webp`: cropped forest artwork from the supplied animal-free concept (the source UI has been excluded from the crop)

## Scope and limitations
This is a 2.5D-style artwork-based prototype, not a real-time 3D forest or fully procedural scene. Trees, mountains, rocks and foliage are baked into the background artwork; selected canopy leaves, branches, distant tree crowns and foreground plants sway via feathered artwork deformation; the pond surface, ambient lighting and floating motes are also animated. The crop and responsive framing differ slightly from the reference, particularly on narrow screens. The time and weather are static demo labels. All controls are visual placeholders, as requested. Wind is a 2D distortion effect, not independent geometry or a physics simulation. Reduced-motion preferences disable environmental animation. No tracking, capture or camera logic are included. The project works offline when opened from a local copy; no service worker is registered.

## Clear view update
Removed the Quiet Forest Clearing information panel to leave the scenery unobstructed. Capture controls and existing wind effects are retained.

## Walking deer update
A spotted deer cut from the earlier concept artwork crosses the clearing periodically. Its four textured legs are articulated in a procedural walk cycle, with a contact shadow and foreground occlusion. The animal is a 2D cut-out, not a 3D model or a hand-animated sprite sheet. The fixed forest art and existing environmental effects remain. Reduced motion displays a still deer.

## Deer action prototype
The deer now has a separate torso, articulated neck, skull/antler texture and four articulated legs. It walks, pauses, raises its head in alert posture, lowers its neck, grazes with small repeated head sweeps, raises its head and makes a subtle chewing-like nod. It then moves to a second grazing location and exits. A short empty interval precedes re-entry from the left. No fade is used.

Action previews: add `?action=walk`, `?action=alert`, `?action=lower`, `?action=graze`, `?action=raise` or `?action=chew` to the HTML URL to start at that action. The animation continues from there. Press keys 1–6 for walk, alert, lower head, graze, raise head and chew respectively. These shortcuts are for prototype testing; they do not activate the camera or other placeholder controls.

Limitations: one 2D photographic view is rigged using masks and joint transforms; perspective changes, independent jaw motion and true 3D anatomical deformation are not implemented. Grazing extends the neck texture and approximates the animal's real motion.
