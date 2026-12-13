# Levi HQ

Persoonlijk bedieningscentrum: taken, deadlines, geld, afspraken en projecten, met een opdrachtbalk die ook je computer bedient.
React + Vite + Tailwind + framer-motion, verpakt als Electron-app. De webversie is een PWA.

## Starten

```bash
npm install
```

```bash
npm run app
```

`npm run dev` start alleen de webversie. `npm test` test het samenvoegen van data tussen apparaten.

## Opdrachtbalk

Ctrl+K in de app, of overal op de computer Ctrl+Shift+Spatie. Typ en kies:

- een programma, map, bestand of Obsidian-notitie om die te openen (Shift+Enter toont een bestand in zijn map);
- een pagina om erheen te springen, of een som (`12*4+2`) om uit te rekenen;
- tekst om door te sturen: begin met `t` (taak), `c` (Claude), `g` (ChatGPT), `b` (beide), `o` (Obsidian Inbox) of `w` (web).

De app opent alleen wat hij zelf heeft gevonden en een vaste lijst systeemopdrachten; er worden nooit vrije commando's uitgevoerd.

## Cloud (Supabase)

Zonder cloud staat alles lokaal op het apparaat. Met cloud hebben pc, MacBook en iPhone dezelfde data; offline werkt alles door en per regel wint de nieuwste wijziging.

1. Maak op supabase.com een gratis project (regio Frankfurt of dichterbij).
2. Open **SQL Editor**, plak de inhoud van `supabase/schema.sql` en klik **Run**.
3. Kopieer onder **Project Settings > API** de **Project URL** en de **anon public** key.
4. In Levi HQ: **Cloud** > plak beide > maak een account en log in. Doe dat op elk apparaat met hetzelfde account.

De anon public key mag in de app staan: row level security zorgt dat iedere gebruiker alleen zijn eigen rijen ziet. Zet nooit de `service_role` key, wachtwoorden, rekeningnummers of BSN in de code of de data.

## Data

- Startdata: `data/levi.json` (alleen projectnamen).
- Via **Data** in het menu: exporteren, importeren, terug naar startdata, starten met de computer.
