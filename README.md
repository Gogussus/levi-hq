# Levi HQ

Persoonlijk dashboard: taken, deadlines, geld, afspraken en projecten in één oogopslag.
React + Vite + Tailwind + framer-motion + lucide-react. Statisch, geen backend, PWA.

## Starten

```bash
npm install
```

```bash
npm run dev
```

## Bouwen

```bash
npm run build
```

De map `dist/` is de complete site. Zet die op elke statische host (Netlify, Vercel, GitHub Pages, Cloudflare Pages).

## Data

- Startdata: `data/levi.json` (taken, betalingen, afspraken, projecten).
- Alles met `"voorbeeld": true` is verzonnen voorbeeldinhoud (in de app gemarkeerd met **VB**).
- Wijzigingen in de app worden lokaal bewaard (localStorage, per apparaat en browser).
- Via **Data** in het menu: exporteren, importeren, voorbeelden wissen, terug naar startdata.
- Zet nooit wachtwoorden, rekeningnummers of BSN in de data.
