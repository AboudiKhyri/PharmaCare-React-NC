# React Suppliers — Local Development

This small React app ports the `_3/3.html` suppliers page into a React + Vite scaffold with UI improvements, RTL support, persistence, pagination, sorting, notifications, and settings.

Quick start:

```bash
cd "c:\Users\Admin\Desktop\eplus_pharmacy_management_system\react-suppliers"
npm install
npm run dev
```

If PowerShell blocks npm scripts due to execution policy, either run commands from Command Prompt, or allow scripts for current user:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force
```

What I changed:
- Ported page into `src/App.jsx` with React state and components
- Added `localStorage` persistence (`suppliers_v1`) and theme persistence
- Implemented pagination, sorting by column, CSV export
- Notifications drawer and Settings modal (dark mode toggle)
- Improved CSS and responsive tweaks in `src/styles.css`

Next steps I can do on request:
- Add unit tests or storybook
- Hook to a backend API for real data
- Polish accessibility and keyboard navigation

API / Database readiness
 - The app includes a lightweight API abstraction in `src/api.js`. By default it uses `localStorage` so you can iterate UI without a backend.
 - To switch to a real API, provide Vite env variables (create `.env` or `.env.local`):

```
VITE_USE_API=true
VITE_API_BASE=https://your.api.server
```

When `VITE_USE_API` is `true`, the `src/api.js` module will call the endpoints under `VITE_API_BASE` (GET /suppliers, POST /suppliers, PUT /suppliers/:id, DELETE /suppliers).

This keeps the UI ready for the database phase while allowing local iteration.

Enjoy — tell me which UI area you want polished next.
