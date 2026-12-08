# FoldEngine 折

Tutorial di origami con animazioni 3D interattive, passo dopo passo (stile istruzioni Lego).

**Online:** https://thomasvallegro.github.io/FoldEngine/

## Cosa fa
- **Catalogo**: Busta a tasca, Segnalibro ad angolo, Scatola Masu, Gru (Orizuru), Rana tradizionale, Giglio.
- **Player 3D**: ogni passo è un'animazione (three.js) che si può ruotare, rallentare, scorrere e ripetere; la linea di piega compare prima del movimento. Fogli con texture di carta washi (colore + rilievo).
- **Crea il tuo origami**: scegli il formato (Quadrato, A4, A5, Lettera US) e costruisci le pieghe sul diagramma con tre metodi — *punto su punto*, *bordo su bordo* o *linea* — con aggancio a vertici, punti medi e griglia (4, 8, 16); tipi valle, monte, piega e riapri, rovescio interna, taglio. L'animazione viene generata dal motore.
- **PDF delle istruzioni**: A4, 6 passi per pagina con diagramma 2D (linee valle/monte) e risultato.
- **Video**: MP4 (WebCodecs + mp4-muxer) 16:9, 1:1 o 9:16 con didascalie; WebM in tempo reale dove l'MP4 non è disponibile.
- **Stampa 3D**, due modalità:
  - *Modello piegato (pieno)*: il modello già piegato (finale o a qualsiasi passo) diventa un pezzo unico rigido — ogni strato è una parete sottile, tutto fuso con [manifold-3d](https://github.com/elalish/manifold) (in `vendor/`, licenza Apache 2.0); orientamento automatico sul piatto e stima dei supporti.
  - *Foglio con cerniere*: crease pattern ricavato dalla sequenza e lastra STL con cerniere incise (valle sopra, monte sotto), più lo schema SVG in scala reale.

Su GitHub Pages i modelli creati vengono salvati nel `localStorage` del browser (nella versione artefatto Claude sono condivisi in un database).

## Struttura
- `src/engine.js` — motore di piegatura (facet rigidi, split, pieghe valle/monte/rovescio, unfold, turn, pose 3D, taglio, crease pattern)
- `src/models.js` — sequenze dei modelli del catalogo
- `src/solid.js` — mesh del modello piegato pieno per la stampa 3D
- `src/app.html` — interfaccia (template)
- `vendor/` — manifold-3d (unione booleana, WebAssembly)
- `build.py` — assembla `index.html` (pagina unica)

```bash
python3 build.py
```

## Limiti noti
- Squash, petalo e rovescio arrivano alla forma corretta, ma il movimento intermedio è approssimato.
- Nella base della rana alcuni strati interni nascosti sono approssimati; il giglio finale è stilizzato.
- Le cerniere in PLA si spezzano dopo poche piegature: meglio PETG/TPU.
