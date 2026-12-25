// Un libro son tres hojas y una última página fija. Se abre como un manga:
// el lomo queda a la derecha y las hojas pasan de izquierda a derecha.
//
// "paso" es la página que se está leyendo: 0 es la tapa, 1 la derecha,
// 2 la izquierda, 3 la derecha siguiente... En pantallas anchas se ven dos
// páginas a la vez, así que solo se usan los pasos pares.
(() => {
  const HOJAS = 3;
  const ULTIMO = HOJAS * 2;
  const $ = (id) => document.getElementById(id);
  const estante = $("estante"), lectura = $("lectura"), saca = $("saca");
  const siguiente = $("siguiente"), anterior = $("anterior"), pagina = $("pagina");
  const unaPagina = matchMedia("(max-width: 719px)");
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");

  let libro = null, hojas = [], caras = [], origen = null;
  let paso = 0, ocupado = false, arrastre = null;

  const pasadas = (p) => Math.ceil(p / 2);
  const salto = () => (unaPagina.matches ? 1 : 2);
  const imagen = (m) => `assets/img/${m.imagen}`;

  // ---------- Estante ----------
  const lomoHTML = (m) => `
    <span class="lomo-numero">${m.numero}</span>
    <span class="lomo-titulo">${m.titulo}</span>
    <span class="lomo-foto" style="background-image:url('${imagen(m)}');background-position:${m.lomo}"></span>`;

  estante.innerHTML = MANGAS.map((m, i) => `
    <li style="--color:${m.color};--alto:${m.alto}">
      <button type="button" class="tomo" data-manga="${i}" aria-haspopup="dialog" aria-label="Sacar ${m.titulo}, tomo ${m.numero}">
        <span class="tomo-cuerpo">
          <span class="tomo-lomo">${lomoHTML(m)}</span>
          <img class="tomo-tapa" src="${imagen(m)}" alt="">
        </span>
      </button>
    </li>`).join("");

  estante.addEventListener("click", (e) => {
    const boton = e.target.closest(".tomo");
    if (boton && !ocupado && !lectura.open) sacar(MANGAS[boton.dataset.manga], boton);
  });

  // ---------- Páginas ----------
  function armar(m) {
    const tapa = `<img src="${imagen(m)}" alt="Portada de ${m.titulo}, tomo ${m.numero}" draggable="false">`;
    const guarda = `
      <p class="guarda-titulo">¡Alto! Este libro se lee al revés</p>
      <p>Los mangas se abren por este lado. Empieza siempre por la página derecha y pasa las hojas desde la izquierda.</p>`;
    const portadilla = `
      <p class="portadilla-japones" lang="ja">${m.japones}</p>
      <div><h3>${m.titulo}</h3><p>${m.autor}</p></div>`;
    const historia = `
      <div class="vineta vineta-foto" style="background-image:url('${imagen(m)}');background-position:${m.foto || m.lomo}"></div>
      <div class="vineta"><h3>De qué trata</h3><p>${m.premisa}</p></div>`;
    const ficha = `
      <div class="vineta vineta-color"><p class="cifra" style="--largo:${m.tomos.length}">${m.tomos}</p><p>tomos</p></div>
      <dl class="vineta">
        <div><dt>Años</dt><dd>${m.anos}</dd></div>
        <div><dt>En la revista</dt><dd>${m.revista}</dd></div>
        <div><dt>Autoría</dt><dd>${m.autor}</dd></div>
      </dl>`;
    const personajes = m.personajes.map(([n, t]) => `<div class="vineta"><h3>${n}</h3><p>${t}</p></div>`).join("");
    const final = `
      <p class="final-japones" lang="ja" aria-hidden="true">おわり</p>
      <h3>Fin</h3>
      <p>${m.portada}</p>
      <a href="${m.enlace}" target="_blank" rel="noopener">Verlo en ${m.tienda}</a>`;

    const hoja = (frente, dorso, i) => `
      <div class="hoja" style="--orden:${HOJAS - i}">
        <section class="cara ${frente[0]}">${frente[1]}</section>
        <section class="cara cara-dorso ${dorso[0]}">${dorso[1]}</section>
      </div>`;

    saca.innerHTML = `
      <div class="libro">
        <div class="canto canto-izq"></div>
        <div class="canto canto-der"></div>
        <section class="cara ultima final">${final}</section>
        ${hoja(["tapa", tapa], ["guarda", guarda], 0)}
        ${hoja(["portadilla", portadilla], ["historia", historia], 1)}
        ${hoja(["ficha", ficha], ["personajes", personajes], 2)}
        <div class="libro-lomo" aria-hidden="true">${lomoHTML(m)}</div>
      </div>`;
    libro = saca.firstElementChild;
    hojas = [...libro.querySelectorAll(".hoja")];
    // Caras en orden de lectura: tapa, derecha, izquierda, derecha...
    caras = [...hojas.flatMap((h) => [...h.children]), libro.querySelector(".ultima")];
  }

  function mostrar(p) {
    paso = Math.max(0, Math.min(ULTIMO, p));
    const f = pasadas(paso), dos = !unaPagina.matches;
    hojas.forEach((h, i) => {
      h.classList.remove("asoma", "arrastrando");
      h.style.removeProperty("--giro");
      h.classList.toggle("pasada", i < f);
    });
    libro.dataset.abierto = f > 0;
    libro.style.setProperty("--pasadas", f);
    // Dónde queda el libro: en la tapa y en páginas sueltas se centra la mitad que se lee
    libro.style.setProperty("--lado", f === 0 ? 1 : dos ? 0 : paso % 2 ? -1 : 1);
    caras.forEach((c, i) => { c.inert = !(i === paso || (dos && f > 0 && i === paso - 1)); });

    siguiente.innerHTML = `<span aria-hidden="true">←</span> ${paso === 0 ? "Abrir" : "Seguir"}`;
    siguiente.disabled = paso === ULTIMO;
    anterior.disabled = paso === 0;
    pagina.textContent = paso === 0 ? "Tapa" : dos ? `Páginas ${paso - 1} y ${paso} de ${ULTIMO}` : `Página ${paso} de ${ULTIMO}`;
  }

  const avanzar = () => { if (!ocupado) mostrar(paso + salto()); };
  const volver = () => { if (!ocupado) mostrar(paso - salto()); };

  // ---------- Sacar y devolver ----------
  // El libro parte de canto, en el lugar de su lomo, y gira hasta mostrar la tapa.
  function desdeElEstante() {
    const a = origen.getBoundingClientRect(), b = saca.getBoundingClientRect();
    const x = a.left + a.width / 2 - (b.left + b.width / 2);
    const y = a.top + a.height / 2 - (b.top + b.height / 2);
    return `translate(${x}px, ${y}px) scale(${a.height / b.height}) rotateY(-90deg)`;
  }

  function sacar(m, boton) {
    origen = boton;
    armar(m);
    lectura.style.setProperty("--color", m.color);
    $("lectura-titulo").textContent = m.titulo;
    mostrar(0);
    lectura.showModal();
    siguiente.focus({ preventScroll: true });
    boton.classList.add("afuera");
    lectura.classList.add("visible");
    if (!quieto.matches) {
      // No bloquea nada: si tocan el libro mientras llega, se abre al tiro
      saca.animate(
        [{ transform: desdeElEstante() }, { transform: "none" }],
        { duration: 750, easing: "cubic-bezier(.16,1,.3,1)" }
      );
    }
  }

  async function devolver() {
    if (ocupado || !lectura.open) return;
    ocupado = true;
    arrastre = null;
    saca.getAnimations().forEach((a) => a.finish());
    const abierto = paso > 0;
    mostrar(0);
    if (!quieto.matches) {
      if (abierto) await new Promise((r) => setTimeout(r, 450));
      lectura.classList.remove("visible");
      await saca.animate(
        [{ transform: "none" }, { transform: desdeElEstante() }],
        { duration: 450, easing: "cubic-bezier(.5,0,.2,1)", fill: "forwards" }
      ).finished.catch(() => {});
    }
    lectura.classList.remove("visible");
    origen.classList.remove("afuera");
    lectura.close();
    saca.getAnimations().forEach((a) => a.cancel());
    origen.focus({ preventScroll: true });
    ocupado = false;
  }

  siguiente.addEventListener("click", avanzar);
  anterior.addEventListener("click", volver);
  $("guardar").addEventListener("click", devolver);
  lectura.addEventListener("cancel", (e) => { e.preventDefault(); devolver(); });
  lectura.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") avanzar();
    else if (e.key === "ArrowRight") volver();
  });
  unaPagina.addEventListener("change", () => {
    if (lectura.open) mostrar(unaPagina.matches ? paso : pasadas(paso) * 2);
  });

  // ---------- Pasar las hojas con el dedo o el mouse ----------
  // Arrastrar hacia la derecha avanza y hacia la izquierda retrocede; la hoja sigue al dedo.
  function hojaQueGira(sentido) {
    const f = pasadas(paso), destino = pasadas(Math.max(0, Math.min(ULTIMO, paso + sentido * salto())));
    return destino === f ? null : hojas[Math.min(f, destino)];
  }

  saca.addEventListener("pointerdown", (e) => {
    if (ocupado || e.button || e.target.closest("a")) return;
    saca.getAnimations().forEach((a) => a.finish());
    arrastre = { x: e.clientX, t: e.timeStamp, sentido: 0, hoja: null, avance: 0, id: e.pointerId };
  });

  saca.addEventListener("pointermove", (e) => {
    if (!arrastre) { asomar(e); return; }
    if (e.pointerId !== arrastre.id) return;
    const dx = e.clientX - arrastre.x;
    if (!arrastre.sentido) {
      if (Math.abs(dx) < 8) return;
      arrastre.sentido = Math.sign(dx);
      arrastre.hoja = hojaQueGira(arrastre.sentido);
      saca.setPointerCapture(e.pointerId);
      hojas.forEach((h) => h.classList.remove("asoma"));
      arrastre.hoja?.classList.add("arrastrando");
    }
    arrastre.avance = Math.max(0, Math.min(1, (dx * arrastre.sentido) / (libro.offsetWidth * 0.75)));
    if (arrastre.hoja) {
      const grados = arrastre.avance * 180;
      arrastre.hoja.style.setProperty("--giro", `${arrastre.sentido > 0 ? grados : 180 - grados}deg`);
    }
  });

  function soltar(e) {
    if (!arrastre || e.pointerId !== arrastre.id) return;
    const { sentido, avance, x, t } = arrastre;
    arrastre = null;
    if (ocupado) return;
    if (!sentido) {
      if (e.type === "pointercancel") return;
      // Un toque: la mitad izquierda avanza y la derecha vuelve
      if (paso === 0 || e.clientX < innerWidth / 2) avanzar(); else volver();
      return;
    }
    const rapido = Math.abs(e.clientX - x) / Math.max(1, e.timeStamp - t) > 0.5;
    const completa = e.type !== "pointercancel" && avance > 0 && (avance > 0.3 || rapido);
    mostrar(completa ? paso + sentido * salto() : paso);
  }
  saca.addEventListener("pointerup", soltar);
  saca.addEventListener("pointercancel", soltar);

  // Con mouse, la hoja se levanta un poco para avisar que se puede pasar
  function asomar(e) {
    if (e.pointerType !== "mouse" || ocupado || quieto.matches) return;
    const hoja = hojaQueGira(paso === 0 || e.clientX < innerWidth / 2 ? 1 : -1);
    hojas.forEach((h) => h.classList.toggle("asoma", h === hoja));
  }
  saca.addEventListener("pointerleave", () => { if (!arrastre) hojas.forEach((h) => h.classList.remove("asoma")); });
})();
