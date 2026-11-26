// ========= CONFIGURAÇÃO (trocar antes de publicar) =========
// Número do WhatsApp com DDI + DDD, só dígitos. Ex.: 5555999999999
const WHATSAPP = "5500000000000"; // [PLACEHOLDER: TROCAR PELO NÚMERO REAL]
// ===========================================================

const waUrl = (msg) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;

// Botões com data-wa abrem o WhatsApp com mensagem pronta
document.querySelectorAll("[data-wa]").forEach((el) => {
  el.setAttribute("href", waUrl(el.dataset.wa));
  el.setAttribute("target", "_blank");
  el.setAttribute("rel", "noopener");
  el.addEventListener("click", () => {
    (window.dataLayer = window.dataLayer || []).push({ event: "clique_whatsapp", origem: el.textContent.trim().slice(0, 40) });
  });
});

// Menu mobile
const nav = document.getElementById("nav");
const burger = document.getElementById("burger");
burger.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  burger.setAttribute("aria-expanded", open);
});
document.querySelectorAll("#navLinks a").forEach((a) =>
  a.addEventListener("click", () => { nav.classList.remove("open"); burger.setAttribute("aria-expanded", false); })
);

// Borda do menu ao rolar
// Menu muda de cor quando passa por cima de um bloco colorido (data-nav="red" | "wine"), como na Konq
const navZonas = [...document.querySelectorAll("[data-nav]")];
const temaMenu = () => {
  const y = nav.querySelector(".nav__in").getBoundingClientRect();
  const meio = y.top + y.height / 2;
  const z = navZonas.find((el) => { const r = el.getBoundingClientRect(); return r.top <= meio && r.bottom >= meio; });
  if (z) nav.dataset.theme = z.dataset.nav; else delete nav.dataset.theme;
};
const onScroll = () => { nav.classList.toggle("scrolled", window.scrollY > 8); temaMenu(); };
window.addEventListener("resize", temaMenu);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

// Cartões empilhados: o de baixo encolhe e escurece quando o próximo sobe por cima
const cards = [...document.querySelectorAll("#stack .feat")];
const stackMQ = window.matchMedia("(min-width:980px) and (min-height:700px) and (prefers-reduced-motion:no-preference)");
let ticking = false;
const updateStack = () => {
  ticking = false;
  cards.forEach((card, i) => {
    const next = cards[i + 1];
    if (!stackMQ.matches || !next) { card.style.transform = ""; card.style.setProperty("--dim", 0); return; }
    const top = parseFloat(getComputedStyle(card).top) || 0;
    const r = card.getBoundingClientRect();
    const nr = next.getBoundingClientRect();
    // 0 quando o próximo ainda está abaixo; 1 quando ele chegou ao topo
    const p = Math.min(Math.max((r.bottom - nr.top) / (r.height - (parseFloat(getComputedStyle(next).top) - top)), 0), 1);
    card.style.transform = p > 0 ? `scale(${1 - p * 0.05})` : "";
    card.style.setProperty("--dim", (p * 0.35).toFixed(3));
  });
};
const onStack = () => { if (!ticking) { ticking = true; requestAnimationFrame(updateStack); } };
window.addEventListener("scroll", onStack, { passive: true });
window.addEventListener("resize", onStack);
updateStack();

// Palavra que troca no cartão "Analisar"
const rot = document.getElementById("rotWord");
if (rot && !matchMedia("(prefers-reduced-motion:reduce)").matches) {
  const words = ["Taxas claras", "Imóvel", "Parcela", "Lance", "Prazo"];
  let w = 0;
  setInterval(() => {
    rot.classList.add("out");
    setTimeout(() => { w = (w + 1) % words.length; rot.textContent = words[w]; rot.classList.remove("out"); }, 250);
  }, 2200);
}

// FAQ em abas
const tabs = document.querySelectorAll(".tabs button");
tabs.forEach((b) =>
  b.addEventListener("click", () => {
    tabs.forEach((t) => t.classList.toggle("on", t === b));
    document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("on", p.dataset.panel === b.dataset.tab));
  })
);

// Simulador: interface no estilo Konq, contas pelo motor real da Morais (sim-engine.js)
// Endereço para onde o lead do simulador é enviado (n8n/GHL). Em branco = não envia.
const LEAD_WEBHOOK_SIMULADOR = ""; // [A DEFINIR: webhook do n8n para leads da página principal]
(() => {
  const sim = document.getElementById("simulador");
  if (!sim || typeof calcular !== "function") return;
  const $ = (id) => document.getElementById(id);
  const brl = (v) => "R$ " + Math.round(v).toLocaleString("pt-BR");
  const brl2 = (v) => "R$ " + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pct = (v) => v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";
  const digits = (s) => Number(String(s).replace(/\D/g, "")) || 0;
  const MIN = 100000, MAX = 2000000, STEP = 50000;
  const push = (o) => (window.dataLayer = window.dataLayer || []).push(o);

  const cache = new Map();
  const conta = (credito) => {
    if (!cache.has(credito)) {
      const inp = montarInputs(credito);
      const r = calcular(inp);
      cache.set(credito, { inp, r, fin: calcularFinanciamento(r.creditoDaCarta) });
    }
    return cache.get(credito);
  };
  // carta indicada para uma parcela: a maior carta (de 50 em 50 mil) cuja parcela reduzida cabe no valor
  const cartaParaParcela = (alvo) => {
    let melhor = MIN;
    for (let c = MIN; c <= MAX; c += STEP) if (conta(c).r.parcelaInicial <= alvo) melhor = c;
    return melhor;
  };

  const st = { mode: "imovel", obj: "morar", imovel: 300000, parcela: 1500, lead: null };
  sim.dataset.obj = st.obj;
  const creditoAtual = () => (st.mode === "imovel" ? st.imovel : cartaParaParcela(st.parcela));

  const fill = (rg) => rg.style.setProperty("--p", ((rg.value - rg.min) / (rg.max - rg.min)) * 100 + "%");
  const markQuick = (box, v) => box.querySelectorAll("button").forEach((b) => b.classList.toggle("on", Number(b.dataset.v) === v));

  const render = () => {
    const credito = creditoAtual();
    const { r, fin } = conta(credito);
    // mesma prévia da LP PADRÃO 1: valores com classe .lk ficam borrados até o cadastro
    $("rTitulo").textContent = st.obj === "morar" ? "Prévia: Alavancagem Patrimonial" : "Prévia: Alavancagem Financeira";
    $("rParcela").textContent = brl2(r.parcelaInicial);
    $("rCarta").textContent = brl2(credito);
    $("rAirbnb").textContent = brl2(r.aluguelAirbnb);
    $("rAluguel").textContent = brl2(r.aluguelEstimado);
    $("rInquilino").textContent = pct(r.percentualInquilino);
    $("rEntrada").textContent = brl2(fin.entrada);
    $("rFinParcela").textContent = brl2(fin.parcelaInicialFinanciamento);
    $("rFinTotal").textContent = brl2(fin.custoTotalFinanciamento);
    $("rVenda").textContent = brl2(r.valorVenda);
    $("rLucro").textContent = brl2(r.lucroLiquidoVenda);
    $("rRentMes").textContent = pct(r.retornoAoMesVenda * 100);
    $("rRentTotal").textContent = pct(r.retornoTotalPercent * 100);
    $("rNote").textContent = st.lead
      ? "Estudo desbloqueado. Toca em ver resultado para ver tudo explicado."
      : "Isso é só o começo. Vê o resultado para desbloquear o estudo completo.";
  };

  // ---------- verso: mesmo estudo completo da LP PADRÃO 1 ----------
  const card = (txt, val, hl) => `<div class="rc${hl ? " rc--hl" : ""}"><p>${txt}</p><strong>${val}</strong></div>`;
  const renderBack = () => {
    const credito = creditoAtual();
    const { r, fin } = conta(credito);
    const primeiro = st.lead ? st.lead.nome.split(" ")[0] : "";
    if (st.obj === "morar") {
      $("bTitle").textContent = "Teu estudo de Alavancagem Patrimonial";
      $("bGrid").innerHTML =
        card("Esse é o valor da carta que tu contratou:", brl2(credito)) +
        card("A tua parcela inicial será nesse valor:", brl2(r.parcelaInicial)) +
        card("Esse seria o teu crédito na contemplação. Ele é corrigido ao longo do tempo:", brl2(r.creditoDaCarta)) +
        card("Com esse crédito atualizado, alugando por temporada (tipo Airbnb), tu receberia esse valor por mês:", brl2(r.aluguelAirbnb)) +
        card("Com esse mesmo crédito atualizado, um aluguel tradicional te renderia esse valor por mês:", brl2(r.aluguelEstimado)) +
        card("Considerando o aluguel tradicional, é isso que o inquilino paga do custo total do imóvel:", pct(r.percentualInquilino), true);
      $("bComp").innerHTML = `<p>Comparativo: se esse mesmo Imóvel fosse comprado por financiamento</p><div class="back__grid">` +
        card("Para financiar, essa seria a entrada necessária:", brl2(fin.entrada)) +
        card("Essa seria a tua parcela inicial no financiamento:", brl2(fin.parcelaInicialFinanciamento)) +
        card("E esse seria o custo total, do início ao fim do financiamento:", brl2(fin.custoTotalFinanciamento), true) + `</div>`;
    } else {
      $("bTitle").textContent = "Teu estudo de Alavancagem Financeira";
      $("bGrid").innerHTML =
        card("Esse é o valor da carta que tu contratou:", brl2(credito)) +
        card("A tua parcela inicial será nesse valor:", brl2(r.parcelaInicial)) +
        card("Esse seria o teu crédito na contemplação. Ele é corrigido ao longo do tempo:", brl2(r.creditoDaCarta)) +
        card("Vendendo a tua carta contemplada, com recompra a partir de 20%, esse seria o valor que tu receberia:", brl2(r.valorVenda), true) +
        card("Descontando tudo que tu já investiu até ali, esse seria o teu lucro líquido estimado:", brl2(r.lucroLiquidoVenda)) +
        card("Esse é o retorno médio estimado por mês, até a contemplação:", pct(r.retornoAoMesVenda * 100)) +
        card("E esse é o retorno total estimado sobre tudo que tu investiu:", pct(r.retornoTotalPercent * 100));
      $("bComp").innerHTML = "";
    }
    $("bHello").textContent = primeiro ? `${primeiro}, esses são os números completos da tua simulação.` : "";
    const tipo = st.obj === "morar" ? "Alavancagem Patrimonial" : "Alavancagem Financeira";
    $("bWa").href = waUrl(`Olá! Sou ${st.lead ? st.lead.nome : ""} e fiz o estudo de ${tipo} no site da Morais Capital: carta de ${brl(credito)}, parcela inicial de ${brl(r.parcelaInicial)}. Quero falar com um assessor.`);
  };

  const virar = (paraTras) => {
    if (paraTras) renderBack();
    sim.classList.toggle("flipped", paraTras);
    sim.querySelector(".sim__front").setAttribute("aria-hidden", String(paraTras));
    sim.querySelector(".sim__back").setAttribute("aria-hidden", String(!paraTras));
    const y = sim.getBoundingClientRect().top + window.scrollY - 90;
    if (Math.abs(window.scrollY - y) > 40) window.scrollTo({ top: y, behavior: "smooth" });
  };

  // ---------- pop-up de nome e WhatsApp ----------
  const dlg = $("leadDlg"), form = $("leadSimForm"), err = $("dlgErr");
  const abrirDlg = () => { err.textContent = ""; if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", ""); form.nome.focus(); };
  const fecharDlg = () => { if (dlg.close) dlg.close(); else dlg.removeAttribute("open"); };
  $("dlgClose").addEventListener("click", fecharDlg);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) fecharDlg(); });
  form.whats.addEventListener("input", () => {
    const d = form.whats.value.replace(/\D/g, "").slice(0, 11);
    form.whats.value = d.length > 6 ? `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)} ${d.slice(-4)}` : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d;
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const nome = form.nome.value.trim().replace(/\s+/g, " ");
    const tel = form.whats.value.replace(/\D/g, "");
    if (nome.split(" ").length < 2) { err.textContent = "Informa teu nome completo (nome e sobrenome)."; form.nome.focus(); return; }
    if (tel.length < 10 || tel.length > 11) { err.textContent = "Confere o WhatsApp com DDD."; form.whats.focus(); return; }
    st.lead = { nome, telefone: "55" + tel };
    sim.classList.add("unlocked");
    render();
    const credito = creditoAtual();
    const { inp, r, fin } = conta(credito);
    const payload = {
      origem: "pagina_principal", formulario: "simulador_home", nome, telefone: st.lead.telefone,
      categoria: st.obj === "morar" ? "patrimonio" : "investimento", credito, parcela: r.parcelaInicial,
      simulacao: { inputs: inp, resultado: r, financiamentoComparativo: fin }, pagina: location.href,
    };
    if (LEAD_WEBHOOK_SIMULADOR) {
      try { fetch(LEAD_WEBHOOK_SIMULADOR, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }).catch(() => {}); } catch (_) {}
    }
    push({ event: "lead_enviado", form_local: "simulador_home", categoria: payload.categoria });
    fecharDlg();
    virar(true);
  });

  $("simCta").addEventListener("click", () => {
    push({ event: "simulador_ver_resultado", modo: st.mode, objetivo: st.obj });
    if (st.lead) virar(true); else abrirDlg();
  });
  $("bAgain").addEventListener("click", () => virar(false));
  $("bWa").addEventListener("click", () => push({ event: "clique_whatsapp", origem: "estudo_simulador" }));

  // objetivo: morar / investir
  sim.querySelectorAll(".seg button").forEach((b) => b.addEventListener("click", () => {
    st.obj = b.dataset.obj; sim.dataset.obj = st.obj;
    sim.querySelectorAll(".seg button").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", String(x === b)); });
    render();
  }));

  // modo: sei o valor do imóvel / sei quanto posso pagar
  sim.querySelectorAll(".mode").forEach((b) => b.addEventListener("click", () => {
    st.mode = b.dataset.mode;
    sim.querySelectorAll(".mode").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", String(x === b)); });
    sim.querySelectorAll(".field").forEach((f) => (f.hidden = f.dataset.field !== st.mode));
    render();
  }));

  const ligar = (key, input, range, box, min, max) => {
    const teto = key === "imovel" ? MAX : 1e7;
    const set = (v, from) => {
      st[key] = v;
      if (from !== "input") input.value = v.toLocaleString("pt-BR");
      if (from !== "range") range.value = Math.min(max, Math.max(min, v));
      fill(range); markQuick(box, v); render();
    };
    input.addEventListener("input", () => {
      const v = digits(input.value);
      input.value = v ? v.toLocaleString("pt-BR") : "";
      if (v >= min) set(Math.min(v, teto), "input");
    });
    input.addEventListener("blur", () => set(Math.min(Math.max(digits(input.value) || min, min), teto)));
    range.addEventListener("input", () => set(Number(range.value), "range"));
    box.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => set(Number(b.dataset.v))));
    set(st[key]); // posiciona barra e campo no valor inicial
  };
  ligar("imovel", $("inImovel"), $("rgImovel"), sim.querySelector('.quick[data-for="imovel"]'), MIN, MAX);
  ligar("parcela", $("inParcela"), $("rgParcela"), sim.querySelector('.quick[data-for="parcela"]'), 350, 5150);
})();

// Formulário final
document.getElementById("leadForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  const nome = f.nome.value.trim();
  const whats = f.whats.value.trim();
  if (!nome || whats.replace(/\D/g, "").length < 10) {
    (f.nome.value.trim() ? f.whats : f.nome).focus();
    return;
  }
  const msg = `Olá! Meu nome é ${nome}. Quero conquistar: ${f.objetivo.value}. Melhor horário: ${f.horario.value}. Meu WhatsApp: ${whats}.`;
  (window.dataLayer = window.dataLayer || []).push({ event: "lead_formulario" });
  // TODO: enviar também ao webhook (n8n/GHL) quando o endpoint for definido
  window.open(waUrl(msg), "_blank", "noopener");
});

// Revelar ao rolar
const io = "IntersectionObserver" in window
  ? new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }), { threshold: 0.12 })
  : null;
document.querySelectorAll(".reveal").forEach((el) => (io ? io.observe(el) : el.classList.add("in")));

document.getElementById("ano").textContent = new Date().getFullYear();
