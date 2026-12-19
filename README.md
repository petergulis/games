# Pop-it

Rodinná PWA hra pre deti od 3 do 6 rokov. Dieťa najprv poskladá veľké dieliky a potom popne všetky bodky.

## Spustenie

```bash
npm install
npm run dev
```

Portál beží na `http://localhost:5173`. Samostatná hra: `npm run dev:pop-it`.

## Štruktúra

- `apps/portal` — portál s jednou hrou Pop-it
- `apps/pop-it` — hra, dá sa spustiť aj samostatne
- `packages/shared` — farby, jazyk, skóre, zvuk a úložisko pre ďalšie hry

Ďalší tvar sa pridá záznamom v `apps/pop-it/src/shapes.ts`.

Skóre, jazyk a zvuk ostávajú v zariadení. Hra nemá reklamy, účty ani analytiku.
