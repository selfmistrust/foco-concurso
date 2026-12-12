# Project memory

## Product intent & audience

- App: "FocoConcurso" — study planner for Brazilian public-service exam (concurso) candidates.
- Core entities: **Concurso** (name, órgão, data da prova) → **Disciplinas** → **Tópicos**, each tópico with progress checkboxes: Teoria, Resumo, R1, R2, R3 (revision cycles).
- Full CRUD for concursos and tópicos; edit via inline pencil buttons/modal forms.
- Dashboard with charts (Recharts) for progress tracking.
- Additional study modules: cronômetro (Pomodoro timer), baterias de questões (with banca field), ciclo de estudos, revisões manuais, caderno de erros (error log with filter and creation).
- UI language is pt-BR.

## Brand personality & voice

- Study-productivity tool: practical, encouraging, efficient.
- UI copy in Portuguese (pt-BR).
- Brand symbol: a **flame (chama)** icon, used in logo and favicon, in indigo with light details.

## Visual design & UX direction

- Typography: **Manrope** (global font); applies across all screens, cards, buttons, forms.
- Card-based layout; concurso cards with edit/delete buttons together; topic-row buttons revealed on hover.
- Editing uses pre-filled modal forms (same form for create/edit).
- Empty states exist when no concurso is present.
- **Custom favicon**: flame symbol in indigo with light details, wired into index.html (replaced default Vite icon).
- **Dropdowns are fully custom** (no native `<select>`): one reusable component across all modules. Uniform height, rounded corners, shadow, custom right-side arrow that animates on open, scrollable option list. Hover in indigo; selected option highlighted with a check icon. Consistent light/dark colors; disabled state preserved for dependent fields. Keyboard support (Enter, Space, arrows, Esc); closes on outside click.
- Dark mode support exists and must be maintained.

## Decisions, constraints & rationale

- Stack: Vite + React, JSX, Tailwind, lucide-react icons (global instructions in `.bolt/prompt`).
- Recharts for dashboard charts.
- Data persistence: cloud database with automatic sync, plus local browser storage fallback.
- **Timer architecture**: timer state lives in a global React context (TimerProvider) so it keeps running across pages and while minimized. Full timer is a "Modo Foco" view; a minimized floating widget (overlaying all pages) shows running time, mode, and pause/resume, save, expand controls. Header has a clock button with pulsing green dot indicating an active session; clicking reopens full timer. Widget color indicates mode: indigo = focus, green = break. Saving handled via global context, not props.
- **Draggable widget**: minimized Pomodoro widget is draggable (mouse + touch) via the card body only; internal buttons remain clickable. Position clamps to window bounds (including on resize) and persists (localStorage), restoring on next minimize. Grab cursor while dragging. Default position bottom-right.

## Open questions & assumptions

- Discipline CRUD editing not explicitly requested — assume supported or may be requested.
- Multi-concurso support assumed; switching behavior between concursos unconfirmed.
- Custom dropdown accessibility: aria attributes (role="listbox", aria-expanded) not yet confirmed — verify if a11y concerns arise.
- Favicon exists as a single custom icon; no dark-mode/theme variants or multi-size favicon set (apple-touch-icon, etc.) confirmed yet.