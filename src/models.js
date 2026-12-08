// FoldEngine catalogue — fold sequences
(function (root) {
  const P = (u, v) => ({ cp: [u, v] });
  const fold = (a, b, side, o) => Object.assign({ type: 'fold', line: [a, b], side, mode: 'valley', sel: 'all' }, o || {});
  const mountain = (a, b, side, o) => fold(a, b, side, Object.assign({ mode: 'mountain' }, o || {}));
  const unfold = () => ({ type: 'unfold' });
  const turn = (axis) => ({ type: 'turn', axis: axis || 'y' });
  const rotate = (deg, center) => ({ type: 'rotate', deg, center });
  const pose = (a, b, deg, sel) => ({ type: 'pose', line: [a, b], deg, sel });
  const H = Math.SQRT2;
  const inTri = (a, b, c) => (p) => { // point in triangle (CP)
    const s = (p1, p2, p3) => (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1]);
    const d1 = s(p, a, b), d2 = s(p, b, c), d3 = s(p, c, a);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  };
  const T = (it, en) => ({ it, en });

  const models = [];

  // ------------------------------------------------------------------ POCHETTE
  models.push({
    id: 'busta', ja: '封筒', name: T('Busta a tasca', 'Pocket envelope'), level: 2, red: 'back',
    desc: T('Busta tradizionale chiusa senza colla: l\'ultima falda si infila nella tasca formata dalle laterali.',
      'A traditional glue-free envelope: the last flap slides into the pocket formed by the side flaps.'),
    steps: [
      { t: T('Disponi il foglio a rombo', 'Set the paper as a diamond'), d: T('Lato bianco verso l\'alto, ruota il quadrato di 45°.', 'White side up, rotate the square 45°.'), ops: [rotate(45)] },
      { t: T('Segna la diagonale', 'Crease the diagonal'), d: T('Piega a valle l\'angolo inferiore su quello superiore e riapri: serve come riferimento.', 'Valley-fold the bottom corner to the top one and unfold: it is a reference crease.'),
        ops: [fold(P(-1, 1), P(1, -1), P(-1, -1)), unfold()] },
      { t: T('Angolo inferiore in su', 'Bottom corner up'), d: T('Porta l\'angolo inferiore poco oltre il centro.', 'Bring the bottom corner just past the centre.'),
        ops: [fold([-2, -0.6], [2, -0.6], [0, -1.3])] },
      { t: T('Lato sinistro', 'Left side'), d: T('Piega l\'angolo sinistro verso destra, fin quasi al centro.', 'Fold the left corner to the right, almost to the centre.'),
        ops: [fold([-0.8, -2], [-0.8, 2], [-1.3, 0])] },
      { t: T('Lato destro', 'Right side'), d: T('Piega l\'angolo destro verso sinistra: le due falde laterali formano una tasca.', 'Fold the right corner to the left: the two side flaps form a pocket.'),
        ops: [fold([0.8, -2], [0.8, 2], [1.3, 0])] },
      { t: T('Chiudi nella tasca', 'Tuck into the pocket'), d: T('Piega l\'angolo superiore in giù e infilalo sotto le falde laterali.', 'Fold the top corner down and slide it under the side flaps.'),
        ops: [fold([-2, 0.5], [2, 0.5], [0, 1.3], { mode: 'tuck', under: (c) => Math.abs(c[0] - c[1]) > 1.13 })] },
    ]
  });


  // ------------------------------------------------------------------ CORNER BOOKMARK
  {
    const h = H;
    models.push({
      id: 'segnalibro', ja: '栞', name: T('Segnalibro ad angolo', 'Corner bookmark'), level: 2, red: 'front',
      desc: T('Una piccola piastrella a tasca che si infila sull\'angolo della pagina: le falde laterali si incastrano dentro la tasca.',
        'A small pocket tile that slips over the corner of a page: the side flaps lock inside the pocket.'),
      steps: [
        { t: T('Rombo, colore in basso', 'Diamond, colour down'), d: T('Gira il foglio a rombo con il lato bianco verso l\'alto.', 'Turn the paper into a diamond, white side up.'), ops: [turn(), rotate(45)] },
        { t: T('Piega a metà', 'Fold in half'), d: T('Porta l\'angolo inferiore su quello superiore: ottieni un triangolo.', 'Bring the bottom corner up to the top one: you get a triangle.'),
          ops: [fold([-2, 0], [2, 0], [0, -1])] },
        { t: T('Segna le guide', 'Crease the guides'), d: T('Porta gli angoli sinistro e destro sulla punta e riapri.', 'Bring the left and right corners to the top point and unfold.'),
          ops: [fold([0, 0], [-h / 2, h / 2], [-1, 0.1]), unfold(), fold([0, 0], [h / 2, h / 2], [1, 0.1]), unfold()] },
        { t: T('Apri la tasca', 'Make the pocket'), d: T('Abbassa solo lo strato superiore della punta fino al centro della base.', 'Fold only the top layer of the point down to the middle of the base.'),
          ops: [fold([-1, h / 2], [1, h / 2], [0, h - 0.05], { sel: { pick: [0, h - 0.05] } })] },
        { t: T('Infila nella tasca', 'Tuck into the pocket'), d: T('Porta gli angoli laterali sulla punta lungo le guide, infilandoli dentro la tasca, sotto il triangolo abbassato.', 'Bring the side corners up along the guides, slipping them inside the pocket, under the lowered triangle.'),
          ops: [fold([0, 0], [-h / 2, h / 2], [-1, 0.1], { mode: 'tuck', under: { pts: [[0, 0.35]] } }),
            fold([0, 0], [h / 2, h / 2], [1, 0.1], { mode: 'tuck', under: { pts: [[0, 0.35]] } })] },
        { t: T('Pronto', 'Done'), d: T('Gira il segnalibro: la tasca si infila sull\'angolo della pagina.', 'Turn the bookmark over: the pocket slips over the corner of a page.'), ops: [turn()] },
      ]
    });
  }


  // ------------------------------------------------------------------ MASU
  {
    const a = Math.SQRT2 / 4; // 0.3535
    const tagL = (f) => f.tags && f.tags.includes('L'), tagR = (f) => f.tags && f.tags.includes('R');
    const side = (sgn) => [ // raise side wall sgn=-1 left, +1 right
      pose([sgn * a, -2, 0], [sgn * a, 2, 0], sgn < 0 ? -90 : 90, (c, f, w) => (sgn < 0 ? tagL(f) : tagR(f)) && Math.abs(w[1]) < a - 1e-6)];
    const end = (e) => { // e=+1 top end, -1 bottom end
      const ops = [];
      // gusset triangles fold over the diagonals
      [-1, 1].forEach(sg => {
        ops.push(pose([sg * a, e * a, 0.05], [0, e * 2 * a, 0.05], 180,
          (c, f, w) => (sg < 0 ? tagL(f) : tagR(f)) && e * w[1] > a && (e * w[1] - sg * w[0]) < 2 * a - 1e-6));
      });
      ops.push(pose([-2, e * a, 0], [2, e * a, 0], e > 0 ? 90 : -90, (c, f, w) => e * w[1] > a + 1e-6));
      return ops;
    };
    const tip = (e) => [
      pose([-2, e * a, a], [2, e * a, a], e > 0 ? 180 : -180, (c, f, w) => w[2] > a + 1e-4 && e * w[1] > 0),
      pose([-2, e * a, 0], [2, e * a, 0], e > 0 ? -90 : 90, (c, f, w) => w[2] < -1e-4 && e * w[1] > 0),
    ];
    models.push({
      id: 'masu', ja: '枡', name: T('Scatola Masu', 'Masu box'), level: 3, red: 'back',
      desc: T('La scatola tradizionale giapponese, un tempo usata per misurare il riso. Robusta, senza colla, con pareti a doppio strato.',
        'The traditional Japanese box once used to measure rice. Sturdy, glue-free, with double-layered walls.'),
      steps: [
        { t: T('Segna le diagonali', 'Crease the diagonals'), d: T('Lato bianco in alto. Piega a metà lungo le due diagonali e riapri.', 'White side up. Fold in half along both diagonals and unfold.'),
          ops: [fold(P(-1, -1), P(1, 1), P(-1, 1)), unfold(), fold(P(-1, 1), P(1, -1), P(1, 1)), unfold()] },
        { t: T('Angoli al centro (blintz)', 'Corners to the centre (blintz)'), d: T('Porta i quattro angoli esattamente al centro.', 'Bring all four corners exactly to the centre.'),
          ops: [fold(P(1, 0), P(0, 1), P(1, 1)), fold(P(0, 1), P(-1, 0), P(-1, 1)), fold(P(-1, 0), P(0, -1), P(-1, -1)), fold(P(0, -1), P(1, 0), P(1, -1))] },
        { t: T('Ruota', 'Rotate'), d: T('Ruota il quadrato di 45° così che i lati siano dritti.', 'Rotate the square 45° so its sides are straight.'), ops: [rotate(45)] },
        { t: T('Lati al centro: segna', 'Sides to centre: crease'), d: T('Porta il lato superiore e quello inferiore al centro, segna bene e riapri.', 'Bring the top and bottom edges to the centre, crease firmly and unfold.'),
          ops: [fold([-1, a], [1, a], [0, 0.6]), unfold(), fold([-1, -a], [1, -a], [0, -0.6]), unfold()] },
        { t: T('Lati al centro: segna (2)', 'Sides to centre: crease (2)'), d: T('Ripeti con il lato sinistro e quello destro.', 'Repeat with the left and right edges.'),
          ops: [fold([-a, -1], [-a, 1], [-0.6, 0]), unfold(), fold([a, -1], [a, 1], [0.6, 0]), unfold()] },
        { t: T('Apri due falde', 'Open two flaps'), d: T('Riapri le falde superiore e inferiore del blintz.', 'Unfold the top and bottom blintz flaps.'),
          ops: [fold([-1, 2 * a], [1, 2 * a], [0, 0], { sel: { pick: [0, 0.4] } }), fold([-1, -2 * a], [1, -2 * a], [0, 0], { sel: { pick: [0, -0.4] } })] },
        { t: T('Laterali al centro', 'Sides to the centre'), d: T('Piega i lati sinistro e destro al centro, lungo le pieghe già segnate.', 'Fold the left and right sides to the centre along the existing creases.'),
          ops: [fold([-a, -2], [-a, 2], [-0.6, 0], { tag: 'L' }), fold([a, -2], [a, 2], [0.6, 0], { tag: 'R' })] },
        { t: T('Alza le pareti', 'Raise the walls'), d: T('Apri le laterali a 90° e solleva un\'estremità: gli angoli rientrano lungo le diagonali.', 'Open the sides to 90° and lift one end: the corners tuck in along the diagonals.'),
          merge: true, ops: [...side(-1), ...side(1), ...end(1)] },
        { t: T('Ripiega dentro', 'Fold inside'), d: T('Porta la punta oltre il bordo e appoggiala sul fondo della scatola.', 'Bring the point over the rim and lay it on the bottom of the box.'),
          merge: true, ops: tip(1) },
        { t: T('Altra estremità', 'Other end'), d: T('Ripeti dall\'altra parte: la scatola si blocca da sola.', 'Repeat on the other side: the box locks itself.'),
          merge: true, ops: [...end(-1), ...tip(-1)] },
      ]
    });
  }


  // ------------------------------------------------------------------ shared bases
  const A = Math.SQRT1_2; // 0.7071
  const angOf = (c) => { let t = Math.atan2(c[1], c[0]) * 180 / Math.PI; if (t < 0) t += 360; return t; };
  const squareBaseOps = () => [{
    type: 'collapse',
    lines: [[-1, -1, 1, 1, false], [-1, 1, 1, -1, true], [-1, 0, 1, 0, true], [0, -1, 0, 1, true]],
    rootPt: [0.66, 0.33], root: [[[0, 0], [0, A]], [[1, 0], [A, 0]], [[1, 1], [0, -A]]],
    rank: (c) => [3, 3, 2, 1, 0, 0, 1, 2][Math.floor(angOf(c) / 45) % 8],
  }];
  const preCreaseSquare = () => [
    { t: T('Segna le diagonali', 'Crease the diagonals'), d: T('Lato bianco in alto. Piega a valle lungo entrambe le diagonali e riapri.', 'White side up. Valley-fold along both diagonals and unfold.'),
      ops: [fold(P(-1, -1), P(1, 1), P(-1, 1)), unfold(), fold(P(-1, 1), P(1, -1), P(1, 1)), unfold()] },
    { t: T('Gira e segna le mediane', 'Turn over, crease the midlines'), d: T('Gira il foglio. Piega a metà in orizzontale e in verticale, riapri.', 'Turn the paper over. Fold in half horizontally and vertically, unfold.'),
      ops: [turn(), fold(P(-1, 0), P(1, 0), P(0, 1)), unfold(), fold(P(0, -1), P(0, 1), P(1, 0)), unfold()] },
    { t: T('Base preliminare', 'Preliminary base'), d: T('Le pieghe guidano il foglio: porta i quattro angoli in basso e chiudi il quadrato.', 'Let the creases guide the paper: bring all four corners down and collapse into a square.'),
      ops: squareBaseOps() },
  ];
  // geometry of the square base (C top, P bottom)
  const t225 = Math.tan(Math.PI / 8);
  const Qr = [A * (2 * Math.sin(Math.PI / 8) / (Math.sin(Math.PI / 8) + Math.cos(Math.PI / 8))) / 1, 0];
  const qs = 2 * A / (Math.sin(Math.PI / 8) + Math.cos(Math.PI / 8));
  const QR = [qs * Math.sin(Math.PI / 8), -A + qs * Math.cos(Math.PI / 8)], QL = [-QR[0], QR[1]];
  const PB = [0, -A];
  const kite = (o) => [fold(PB, QR, [0.6, 0], Object.assign({ sel: { pick: [0.45, 0] } }, o || {})), fold(PB, QL, [-0.6, 0], Object.assign({ sel: { pick: [-0.45, 0] } }, o || {}))];
  const petalOps = (quad) => [...kite(), fold([-1, QR[1]], [1, QR[1]], [0, -0.5], { sel: (c, f, w) => quad(c) })];
  const qNE = (c) => c[0] > 0 && c[1] > 0, qSW = (c) => c[0] < 0 && c[1] < 0, qNW = (c) => c[0] < 0 && c[1] > 0, qSE = (c) => c[0] > 0 && c[1] < 0;
  const birdBase = () => [
    ...preCreaseSquare(),
    { t: T('Pieghe ad aquilone', 'Kite folds'), d: T('Porta i bordi inferiori dello strato superiore sulla linea centrale.', 'Bring the lower edges of the top layer to the centre line.'), ops: kite() },
    { t: T('Segna la punta', 'Crease the top'), d: T('Piega in giù il triangolo superiore sopra gli aquiloni, segna bene e riapri.', 'Fold the top triangle down over the kites, crease well and unfold.'),
      ops: [fold([-1, QR[1]], [1, QR[1]], [0, 0.6]), unfold()] },
    { t: T('Riapri gli aquiloni', 'Unfold the kites'), d: T('Riapri le due pieghe ad aquilone.', 'Unfold the two kite folds.'),
      ops: [fold(PB, QR, [0.12, 0], { sel: { pick: [0.12, 0] } }), fold(PB, QL, [-0.12, 0], { sel: { pick: [-0.12, 0] } })] },
    { t: T('Piega a petalo', 'Petal fold'), d: T('Solleva l\'angolo inferiore dello strato superiore lungo la piega orizzontale: i lati rientrano sulle pieghe ad aquilone.', 'Lift the bottom corner of the top layer along the horizontal crease: the sides fold in on the kite creases.'),
      ops: petalOps(qNE) },
    { t: T('Gira e ripeti', 'Turn over and repeat'), d: T('Gira il modello e ripeti la piega a petalo sul retro: è la base dell\'uccello.', 'Turn the model over and repeat the petal fold on the back: this is the bird base.'),
      ops: [turn(), ...petalOps(qSW)] },
  ];


  // ------------------------------------------------------------------ frog base
  const S22 = Math.sin(Math.PI / 8), C22 = Math.cos(Math.PI / 8);
  const CT = [0, A], PB2 = [0, -A];
  const oct = (c) => Math.floor(angOf(c) / 45) % 8;
  const inOct = (...os) => (c) => os.includes(oct(c));
  const bR = [CT[0] + S22, CT[1] - C22], bL = [CT[0] - S22, CT[1] - C22];
  const squashR = (ft, fb) => [
    fold(CT, PB2, [0.6, 0], { sel: inOct(ft) }),
    fold(CT, bL, [-0.6, 0], { sel: inOct(ft) }),
    fold(CT, bR, [0.6, 0], { sel: inOct(fb) })];
  const squashL = (ft, fb) => [
    fold(CT, PB2, [-0.6, 0], { sel: inOct(ft) }),
    fold(CT, bR, [0.6, 0], { sel: inOct(ft) }),
    fold(CT, bL, [-0.6, 0], { sel: inOct(fb) })];
  const bookL2R = (o) => fold(CT, PB2, [-0.6, 0], { sel: o });
  const bookR2L = (o) => fold(CT, PB2, [0.6, 0], { sel: o });
  const sqTxt = T('Solleva la falda in verticale, aprila e schiacciala in modo simmetrico sulla linea centrale.', 'Lift the flap upright, open it and squash it flat, symmetric on the centre line.');
  const frogSquashes = () => [
    { t: T('Piega a schiaccio', 'Squash fold'), d: sqTxt, merge: true, ops: squashR(0, 7) },
    { t: T('Gira pagina e schiaccia', 'Turn the page, squash'), d: T('Porta a destra la metà sinistra appena schiacciata, poi schiaccia la falda successiva.', 'Bring the left half you just squashed to the right, then squash the next flap.'),
      ops: [bookL2R(inOct(0)), ...squashL(1, 2).map((o, i) => i ? Object.assign(o, { with: true }) : o)] },
    { t: T('Gira e schiaccia', 'Turn over, squash'), d: T('Gira il modello e schiaccia la falda in alto a destra.', 'Turn the model over and squash the top right flap.'),
      ops: [turn(), ...squashR(4, 3).map((o, i) => i ? Object.assign(o, { with: true }) : o)] },
    { t: T('Ultima falda', 'Last flap'), d: T('Gira pagina e schiaccia l\'ultima falda: la base è ora simmetrica.', 'Turn the page and squash the last flap: the base is now symmetric.'),
      ops: [bookL2R(inOct(4)), ...squashL(5, 6).map((o, i) => i ? Object.assign(o, { with: true }) : o)] },
  ];
  const QF = 0.29289;
  const fkite = (m) => [fold(PB2, [QF, 0], [0.4, -0.25], { sel: { pick: [0.3, -0.25] }, tag: 'k' + m }), fold(PB2, [-QF, 0], [-0.4, -0.25], { sel: { pick: [-0.3, -0.25] }, tag: 'k' + m })];
  const wedge = (m) => (c) => { let d = Math.abs(((angOf(c) - m) % 360 + 540) % 360 - 180); return d < 22.5; };
  const faceOf = (m) => (c) => { let d = Math.abs(((angOf(c) - m) % 360 + 540) % 360 - 180); return d < 45; };
  const fpetal = (m) => [...fkite(m), fold([-1, 0], [1, 0], [0, -0.5], { sel: (c, f) => wedge(m)(c) })];

  // ------------------------------------------------------------------ ORIZURU
  {
    const s11 = Math.sin(Math.PI / 16), c11 = Math.cos(Math.PI / 16);
    const narrow = () => [fold(PB, [PB[0] + s11, PB[1] + c11], [0.3, -0.3], { sel: { pick: [0.13, -0.2] } }), fold(PB, [PB[0] - s11, PB[1] + c11], [-0.3, -0.3], { sel: { pick: [-0.13, -0.2] } })];
    models.push({
      id: 'orizuru', ja: '折り鶴', name: T('Gru (Orizuru)', 'Crane (Orizuru)'), level: 4, red: 'back',
      desc: T('Il simbolo dell\'origami giapponese. Si parte dalla base preliminare, si costruisce la base dell\'uccello con due pieghe a petalo e si modellano collo, coda, testa e ali.',
        'The symbol of Japanese origami. Start from the preliminary base, build the bird base with two petal folds, then shape neck, tail, head and wings.'),
      steps: [
        ...birdBase(),
        { t: T('Assottiglia le zampe', 'Narrow the legs'), d: T('Porta i bordi inferiori dello strato superiore al centro. Gira e ripeti.', 'Bring the lower edges of the top layer to the centre. Turn over and repeat.'),
          ops: [...narrow(), turn(), ...narrow()] },
        { t: T('Collo e coda', 'Neck and tail'), d: T('Piega a rovescio interna le due punte inferiori verso l\'alto, tra gli strati del corpo.', 'Inside-reverse-fold both lower points up, between the layers of the body.'),
          ops: [fold([0.02, 0.24], [0.44, 0.15], [0.05, -0.5], { mode: 'reverse', sel: { pick: [0.04, -0.45] } }),
            fold([-0.02, 0.24], [-0.44, 0.15], [-0.05, -0.5], { mode: 'reverse', sel: { pick: [-0.04, -0.45] } })] },
        { t: T('La testa', 'The head'), d: T('Piega a rovescio interna la punta del collo per formare la testa.', 'Inside-reverse-fold the tip of the neck to form the head.'),
          ops: [fold([-0.3225, 0.9237], [-1.4109, 1.2044], [-0.39, 1.1], { mode: 'reverse', sel: (c, f, w) => w[0] < -0.15 })] },
        { t: T('Le ali', 'The wings'), d: T('Abbassa le ali lungo la linea orizzontale, una davanti e una dietro, e gonfia leggermente il corpo. 千羽鶴: mille gru esaudiscono un desiderio.', 'Bring the wings down along the horizontal line, one in front and one behind, and gently puff the body. Senbazuru: a thousand cranes grant a wish.'),
          merge: true, ops: [pose([-1, QR[1], 0], [1, QR[1], 0], 95, (c, f, w) => qNE(c) && w[1] > QR[1] + 1e-6),
            pose([-1, QR[1], 0], [1, QR[1], 0], -95, (c, f, w) => qSW(c) && w[1] > QR[1] + 1e-6)] },
      ]
    });
  }


  const page = (...os) => fold(CT, PB2, [-0.6, 0], { sel: inOct(...os) });
  const ptxt = T('Porta i bordi inferiori dello strato superiore al centro, poi solleva il lembo inferiore lungo la linea orizzontale: piega a petalo.', 'Bring the lower edges of the top layer to the centre, then lift the lower flap along the horizontal line: petal fold.');
  const frogBase = () => [...preCreaseSquare(), ...frogSquashes(),
    { t: T('Piega a petalo', 'Petal fold'), d: ptxt, ops: fpetal(270) },
    { t: T('Gira e ripeti', 'Turn over and repeat'), d: T('Gira il modello e ripeti la piega a petalo.', 'Turn the model over and repeat the petal fold.'), ops: [turn(), ...fpetal(90)] },
    { t: T('Gira pagina e ripeti', 'Turn the page, repeat'), d: T('Porta a destra uno strato da sinistra: compare una faccia nuova. Piega a petalo.', 'Move one layer from left to right: a fresh face appears. Petal fold it.'), ops: [page(2, 3), ...fpetal(180)] },
    { t: T('Ultima faccia', 'Last face'), d: T('Gira, sposta uno strato e piega a petalo l\'ultima faccia: base della rana completata.', 'Turn over, move one layer and petal fold the last face: the frog base is complete.'), ops: [turn(), page(6, 7), ...fpetal(0)] },
  ];
  const s11 = Math.sin(Math.PI / 16), c11 = Math.cos(Math.PI / 16);
  const narrowF = () => [fold(PB2, [PB2[0] + s11, PB2[1] + c11], [0.3, -0.3], { sel: { pick: [0.12, -0.3] } }), fold(PB2, [PB2[0] - s11, PB2[1] + c11], [-0.3, -0.3], { sel: { pick: [-0.12, -0.3] } })];
  const pageR = (...os) => fold(CT, PB2, [0.6, 0], { sel: inOct(...os) });
  const narrowAll = (pg) => [
    { t: T('Assottiglia (1)', 'Narrow (1)'), d: T('Porta i bordi inferiori dello strato superiore sulla linea centrale. Gira e ripeti.', 'Bring the lower edges of the top layer to the centre line. Turn over and repeat.'),
      ops: [...narrowF(), turn(), ...narrowF()] },
    { t: T('Assottiglia (2)', 'Narrow (2)'), d: T('Gira pagina per scoprire una faccia nuova e ripeti; poi gira, gira pagina e ripeti sull\'ultima.', 'Turn a page to reveal a fresh face and repeat; then turn over, turn a page and repeat on the last one.'),
      ops: [turn(), (pg || page)(0, 1), ...narrowF(), turn(), (pg || page)(4, 5), ...narrowF()] },
  ];
  // ------------------------------------------------------------------ RANA
  {
    const rev = (a, b, side, pick, o) => fold(a, b, side, Object.assign({ mode: 'reverse', sel: { pick } }, o || {}));
    models.push({
      id: 'rana', ja: '蛙', name: T('Rana tradizionale', 'Traditional frog'), level: 5, red: 'back',
      desc: T('La rana classica dalla base omonima: quattro squash, quattro pieghe a petalo e otto pieghe a rovescio per zampe e piedi.',
        'The classic frog from its own base: four squash folds, four petal folds and eight reverse folds for legs and feet.'),
      steps: [...frogBase(), ...narrowAll(),
        { t: T('Zampe anteriori', 'Front legs'), d: T('Piega a rovescio interna le due zampe superiori verso l\'alto e in fuori.', 'Inside-reverse-fold the two upper legs up and outwards.'),
          ops: [rev([-0.02, -0.02], [-0.72, -0.32], [-0.05, -0.6], [-0.03, -0.5]), rev([0.02, -0.02], [0.72, -0.32], [0.05, -0.6], [0.03, -0.5])] },
        { t: T('Zampe posteriori', 'Back legs'), d: T('Piega a rovescio le due zampe rimaste verso l\'esterno.', 'Reverse-fold the two remaining legs outwards.'),
          ops: [rev([-0.02, -0.2], [-0.42, -0.98], [-0.05, -0.6], [-0.03, -0.5], { sel: { pick: [-0.03, -0.5], from: 'bottom' } }), rev([0.02, -0.2], [0.42, -0.98], [0.05, -0.6], [0.03, -0.5], { sel: { pick: [0.03, -0.5], from: 'bottom' } })] },
        { t: T('Ginocchia', 'Knees'), d: T('Piega a rovescio le zampe posteriori a metà, verso il basso.', 'Reverse-fold the back legs halfway, pointing down.'),
          ops: [fold([-0.2465, -0.34], [-1.3105, -1.8886], [-0.44, -0.48], { mode: 'reverse', sel: (c, f, w) => w[0] < -0.15 && w[1] < -0.2 }),
            fold([0.2465, -0.34], [1.3105, -1.8886], [0.44, -0.48], { mode: 'reverse', sel: (c, f, w) => w[0] > 0.15 && w[1] < -0.2 })] },
        { t: T('Piedi', 'Feet'), d: T('Piega a rovescio le punte delle zampe anteriori verso l\'esterno.', 'Reverse-fold the tips of the front legs outwards.'),
          ops: [fold([-0.4151, 0.354], [-2.0099, 1.3425], [-0.5, 0.47], { mode: 'reverse', sel: (c, f, w) => w[0] < -0.3 && w[1] > 0.25 }),
            fold([0.4151, 0.354], [2.0099, 1.3425], [0.5, 0.47], { mode: 'reverse', sel: (c, f, w) => w[0] > 0.3 && w[1] > 0.25 })] },
        { t: T('Pronta a saltare', 'Ready to jump'), d: T('Gira la rana: soffia delicatamente nel foro sotto il corpo per gonfiarla. カエル (kaeru) significa anche "tornare": porta fortuna nei viaggi.', 'Turn the frog over: gently blow into the hole under the body to inflate it. Kaeru also means "to return": a good-luck charm for travellers.'),
          ops: [turn()] },
      ]
    });
  }

  // ------------------------------------------------------------------ GIGLIO
  {
    const fins = { 0: 45, 1: 45, 2: -45, 3: -45, 4: 45, 5: 45, 6: -45, 7: -45 };
    const finDir = (o) => { // target radial direction of octant o
      const right = [0, 1, 6, 7].includes(o), a = fins[o] * Math.PI / 180;
      return right ? [Math.cos(a), 0, -Math.sin(a)] : [-Math.cos(a), 0, Math.sin(a)];
    };
    const fanOps = [0, 1, 2, 3, 4, 5, 6, 7].map(o => pose([0, -1, 0], [0, 1, 0], fins[o], (c, f) => oct(c) === o));
    const curl = (yh, deg) => [[0, 1], [2, 3], [4, 5], [6, 7]].map(([o1, o2]) => {
      const r = finDir(o1), n = [-r[2], 0, r[0]];
      return pose([0, yh, 0], [n[0], yh, n[2]], -deg, (c, f, w) => (oct(c) === o1 || oct(c) === o2) && (w[1] - yh) > 1e-4 && Math.hypot(w[0], w[2]) < 2);
    });
    models.push({
      id: 'giglio', ja: '百合', name: T('Giglio', 'Lily'), level: 5, red: 'back',
      desc: T('Un fiore a quattro petali dalla base della rana: lo stelo si assottiglia, i petali si aprono e si arricciano verso l\'esterno.',
        'A four-petal flower from the frog base: the stem is narrowed, the petals open and curl outwards.'),
      steps: [...frogBase(),
        { t: T('Capovolgi', 'Turn upside down'), d: T('Ruota il modello: le quattro punte libere, che diventeranno i petali, vanno in alto.', 'Rotate the model: the four free points, the future petals, go to the top.'), ops: [rotate(180)] },
        ...narrowAll(pageR),
        { t: T('Apri il fiore', 'Open the flower'), d: T('Separa i quattro petali e distribuiscili a croce attorno allo stelo.', 'Separate the four petals and spread them in a cross around the stem.'), merge: true, ops: fanOps },
        { t: T('Arriccia i petali', 'Curl the petals'), d: T('Arrotola ogni petalo verso l\'esterno, aiutandoti con una matita. 百合 (yuri) simboleggia purezza.', 'Roll each petal outwards, helped by a pencil. Yuri (lily) symbolises purity.'), merge: true, ops: [...curl(0.06, 38), ...curl(0.38, 38)] },
      ]
    });
  }

  root.FE_MODELS = models;
  root.FE_HELPERS = { P, fold, mountain, unfold, turn, rotate, pose, inTri, T, H };
  if (typeof module !== 'undefined') module.exports = { models, helpers: root.FE_HELPERS };
})(typeof window !== 'undefined' ? window : globalThis);
