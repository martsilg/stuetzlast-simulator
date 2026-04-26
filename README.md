# Stützlast-Simulator

Interaktiver Simulator zur Berechnung der Stützlast an der Anhängerkupplung bei beladenem Wohnwagen. Gewichte lassen sich per Drag-and-Drop auf dem Grundriss verschieben, die Geometrie des Wohnwagens (Deichsellänge, Aufbaulänge, Achsposition) ist frei konfigurierbar.

## Stack

- Vite 5
- React 18
- Keine weiteren Runtime-Dependencies

## Lokale Entwicklung

```bash
npm install
npm run dev
```

Dev-Server läuft auf http://localhost:5173.

## Produktions-Build

```bash
npm run build
npm run preview
```

Build-Artefakte liegen in `dist/`.

## Deployment auf Vercel via GitHub

1. Projekt auf GitHub pushen:

   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/DEIN_USER/stuetzlast-simulator.git
   git push -u origin main
   ```

2. Auf [vercel.com/new](https://vercel.com/new) einloggen und das Repo importieren.

3. Vercel erkennt Vite automatisch:
   - Framework Preset: **Vite**
   - Build Command: `npm run build` (auto)
   - Output Directory: `dist` (auto)
   - Install Command: `npm install` (auto)

4. Auf **Deploy** klicken. Nach ~30 Sekunden ist die App unter einer `*.vercel.app` URL erreichbar.

Jeder weitere `git push` auf `main` triggert automatisch ein neues Deployment.

## Physik

Die Stützlast ergibt sich aus dem Drehmoment-Gleichgewicht um die Radachse:

```
F_stütz = F_stütz,leer + (Σ mᵢ · xᵢ) / L_kupplung→achse
```

- `xᵢ` ist der Abstand jeder Last zur Achse (positiv in Richtung Kupplung)
- Lasten vor der Achse erhöhen die Stützlast
- Lasten hinter der Achse reduzieren sie

Die Leer-Stützlast `F_stütz,leer` ist wohnwagenspezifisch und steht im Fahrzeugschein (typisch 4–7 % des Leergewichts).

## Sicherheitsgrenzen

- **Minimum**: 4 % vom Gesamtgewicht oder 25 kg (je nachdem, was höher ist) — Schlingergefahr bei zu geringer Stützlast
- **Maximum**: Wert aus Fahrzeug-Typenschild oder Anhängerkupplung (der niedrigere gilt) — oft 75–100 kg bei Pkw

Werte im Simulator sind Abschätzungen. Für präzise Messungen eine Stützlastwaage (Reich, AL-KO, ca. 20–40 €) verwenden.

## Lizenz

MIT
