# FoldEngine 折

Tutorial di origami con animazioni 3D interattive, passo dopo passo (stile istruzioni Lego).

**Online:** https://thomasvallegro.github.io/FoldEngine/

## Cosa fa
- **Catalogo**: Busta a tasca, Segnalibro ad angolo, Scatola Masu, Gru (Orizuru), Rana tradizionale, Giglio.
- **Player 3D**: ogni passo è un'animazione (three.js) che si può ruotare, rallentare, scorrere e ripetere; la linea di piega compare prima del movimento. Fogli con texture di carta washi (colore + rilievo).
- **Crea il tuo origami**: scegli il formato (Quadrato, A4, A5, Lettera US), disegna le pieghe sul diagramma (valle, monte, piega e riapri, rovescio interna, taglio); l'animazione viene generata dal motore.
- **Stampa 3D**: dalla sequenza viene ricavato il crease pattern e generata una lastra STL con cerniere incise (valle sopra, monte sotto), più lo schema SVG in scala reale.

Su GitHub Pages i modelli creati vengono salvati nel `localStorage` del browser (nella versione artefatto Claude sono condivisi in un database).

## Struttura
- `src/engine.js` — motore di piegatura (facet rigidi, split, pieghe valle/monte/rovescio, unfold, turn, pose 3D, taglio, crease pattern)
- `src/models.js` — sequenze dei modelli del catalogo
- `src/app.html` — interfaccia (template)
- `build.py` — assembla `index.html` (pagina unica)

```bash
python3 build.py
```

## Limiti noti
- Squash, petalo e rovescio arrivano alla forma corretta, ma il movimento intermedio è approssimato.
- Nella base della rana alcuni strati interni nascosti sono approssimati; il giglio finale è stilizzato.
- Le cerniere in PLA si spezzano dopo poche piegature: meglio PETG/TPU.
