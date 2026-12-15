import { supabase } from "./supabase.js";
import {
  h, $, toast, heading, dateBR, sqlError,
  loadSettings, setPath, getPath, renderField, storeBase
} from "./admin-loja.js";

// ==========================================
// PADRÕES (iguais aos da loja)
// ==========================================
const MENU_PADRAO = [
  { id: "inicio", label: "Início", visivel: true },
  { id: "colecoes", label: "Coleções", visivel: true },
  { id: "sobre", label: "Sobre", visivel: false },
  { id: "contato", label: "Contato", visivel: false },
  { id: "rastrear", label: "Rastrear pedido", visivel: true },
  { id: "busca", label: "Pesquisar", visivel: true }
];

const ICONES_PADRAO = [
  { id: "conta", label: "Minha conta", visivel: true },
  { id: "favoritos", label: "Favoritos", visivel: true },
  { id: "sacola", label: "Sacola", visivel: true }
];

const SECOES_PADRAO = [
  { id: "banner", tipo: "banner", label: "Banner principal", visivel: true },
  { id: "vitrine", tipo: "vitrine", label: "Vitrine de joias", visivel: true }
];

const DICAS = {
  inicio: "leva ao topo da loja",
  colecoes: "abre a lista de coleções",
  sobre: "leva à faixa Sobre",
  contato: "leva ao rodapé",
  rastrear: "abre o rastreio do pedido",
  busca: "barra de pesquisa",
  conta: "cadastro e login da cliente",
  favoritos: "joias favoritadas",
  sacola: "sacola de compras",
  banner: "faixa grande do topo",
  vitrine: "lista de joias",
  sobre_secao: "faixa rosa"
};

const clone = (value) => structuredClone(value);

// ==========================================
// ESTILOS
// ==========================================
const style = document.createElement("style");

style.textContent = `
.menu-badge {
  margin-left: auto;
  padding: 2px 7px;
  border-radius: 20px;
  background: #C6A15B;
  color: #350C0D;
  font-size: 9px;
  font-style: normal;
}

.ad-oitem {
  border-bottom: 1px solid #F3ECE6;
  padding: 10px 0;
}

.ad-oitem:last-child { border-bottom: 0; }

.ad-orow {
  display: grid;
  grid-template-columns: auto 1fr auto auto auto auto;
  gap: 8px;
  align-items: center;
}

.ad-ohandle { color: #C6A15B; letter-spacing: -2px; font-size: 14px; }

.ad-oextra {
  display: flex;
  gap: 8px;
  margin: 8px 0 0 26px;
  flex-wrap: wrap;
}

.ad-oextra .ad-input { flex: 1; min-width: 180px; }

.ad-odica { font-size: 10px; color: #8B7C79; margin: 4px 0 0 26px; }

.ad-chat {
  display: grid;
  grid-template-columns: 300px 1fr;
  gap: 16px;
  align-items: start;
}

.ad-chat-list { padding: 8px; max-height: 70vh; overflow-y: auto; }

.ad-conv {
  display: block;
  width: 100%;
  text-align: left;
  background: transparent;
  border: 0;
  border-radius: 8px;
  padding: 12px;
  cursor: pointer;
  font-family: inherit;
}

.ad-conv:hover, .ad-conv.active { background: #F4EEE5; }
.ad-conv strong { display: block; font-size: 12px; color: #350C0D; }
.ad-conv small { display: block; font-size: 10px; color: #8B7C79; margin-top: 3px; }
.ad-conv .ad-new {
  float: right;
  background: #C6A15B;
  color: #350C0D;
  border-radius: 20px;
  padding: 1px 8px;
  font-size: 10px;
}

.ad-chat-thread { display: flex; flex-direction: column; min-height: 420px; padding: 0; overflow: hidden; }

.ad-thread-head { padding: 14px 18px; border-bottom: 1px solid #F3ECE6; }
.ad-thread-head strong { color: #350C0D; font-size: 13px; }
.ad-thread-head small { display: block; color: #8B7C79; font-size: 11px; margin-top: 3px; }

.ad-thread-msgs {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  max-height: 52vh;
  overflow-y: auto;
  background: #FAF8F5;
}

.ad-msg { max-width: 78%; padding: 9px 12px; border-radius: 12px; font-size: 12px; line-height: 1.5; }
.ad-msg p { margin: 0; white-space: pre-wrap; word-break: break-word; }
.ad-msg small { display: block; font-size: 9px; opacity: .6; margin-top: 3px; }
.ad-msg.cliente { align-self: flex-start; background: #fff; border: 1px solid #EEE7E1; }
.ad-msg.loja { align-self: flex-end; background: #350C0D; color: #fff; }

.ad-thread-form { display: flex; gap: 8px; padding: 12px; border-top: 1px solid #F3ECE6; }
.ad-thread-form textarea {
  flex: 1; resize: none; padding: 10px; border: 1px solid #E5DCD4;
  border-radius: 8px; font-family: inherit; font-size: 12px; outline: none;
}

@media (max-width: 800px) {
  .ad-chat { grid-template-columns: 1fr; }
  .ad-orow { grid-template-columns: auto 1fr auto auto; }
  .ad-orow > label { grid-column: 2 / -1; }
}
`;

document.head.appendChild(style);

// ==========================================
// MENSAGENS (chat com as clientes)
// ==========================================
let chatTimer = null;

async function updateBadge() {
  const badge = $("#msg-badge");

  if (!badge) return;

  const { data, error } = await supabase.from("conversas").select("nao_lidas_admin");

  if (error || !data) return;

  const total = data.reduce((sum, row) => sum + (Number(row.nao_lidas_admin) || 0), 0);

  badge.textContent = total;
  badge.hidden = total === 0;
}

async function renderMensagens() {
  const page = $("#mensagens");

  clearInterval(chatTimer);

  page.innerHTML = "";
  page.append(heading("Mensagens", "Converse com as clientes que chamaram pelo botão de chat da loja."));

  const listBox = h("div", { class: "ad-card ad-chat-list" });
  const threadBox = h(
    "div",
    { class: "ad-card ad-chat-thread" },
    h("p", { class: "ad-empty", text: "Escolha uma conversa da lista." })
  );

  page.append(h("div", { class: "ad-chat" }, listBox, threadBox));

  let current = null;
  let shownCount = -1;
  let msgsBox = null;

  async function markRead(id) {
    await supabase.from("conversas").update({ nao_lidas_admin: 0 }).eq("id", id);
    updateBadge();
  }

  async function loadList() {
    const { data, error } = await supabase
      .from("conversas")
      .select("*")
      .order("ultima_em", { ascending: false })
      .limit(100);

    if (error) {
      listBox.replaceChildren(sqlError());
      return;
    }

    listBox.innerHTML = "";

    if (!data.length) {
      listBox.append(h("p", { class: "ad-empty", text: "Nenhuma conversa ainda." }));
      return;
    }

    data.forEach(conv => {
      const unread = Number(conv.nao_lidas_admin) || 0;

      const button = h(
        "button",
        { class: `ad-conv${current && current.id === conv.id ? " active" : ""}`, type: "button" },
        unread > 0 ? h("span", { class: "ad-new", text: String(unread) }) : null,
        h("strong", { text: conv.nome || "Visitante" }),
        h("small", { text: `${conv.email || "sem e-mail"} · ${dateBR(conv.ultima_em)}` })
      );

      button.addEventListener("click", () => openThread(conv));

      listBox.append(button);

      if (current && current.id === conv.id && unread > 0) markRead(conv.id);
    });
  }

  async function loadMessages(forceScroll) {
    if (!current || !msgsBox) return;

    const { data, error } = await supabase
      .from("mensagens")
      .select("*")
      .eq("conversa_id", current.id)
      .order("id");

    if (error || !data) return;

    if (data.length === shownCount && !forceScroll) return;

    shownCount = data.length;
    msgsBox.innerHTML = "";

    data.forEach(message => {
      msgsBox.append(
        h(
          "div",
          { class: `ad-msg ${message.autor}` },
          h("p", { text: message.texto }),
          h("small", { text: dateBR(message.criado_em) })
        )
      );
    });

    msgsBox.scrollTop = msgsBox.scrollHeight;
  }

  async function openThread(conv) {
    current = conv;
    shownCount = -1;

    msgsBox = h("div", { class: "ad-thread-msgs" });

    const text = h("textarea", { rows: "2", placeholder: "Escreva sua resposta...", maxlength: "1000" });
    const send = h("button", { class: "ad-btn ad-btn-primary", type: "submit", text: "Enviar" });
    const form = h("form", { class: "ad-thread-form" }, text, send);

    text.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        form.requestSubmit();
      }
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const value = text.value.trim();

      if (!value) return;

      send.disabled = true;

      const { error } = await supabase
        .from("mensagens")
        .insert({ conversa_id: conv.id, autor: "loja", texto: value });

      send.disabled = false;

      if (error) {
        toast("Não foi possível enviar a resposta.", false);
        return;
      }

      await supabase
        .from("conversas")
        .update({ ultima_em: new Date().toISOString() })
        .eq("id", conv.id);

      text.value = "";
      await loadMessages(true);
      loadList();
    });

    threadBox.innerHTML = "";
    threadBox.append(
      h(
        "div",
        { class: "ad-thread-head" },
        h("strong", { text: conv.nome || "Visitante" }),
        h("small", { text: conv.email || "sem e-mail informado" })
      ),
      msgsBox,
      form
    );

    await loadMessages(true);
    await markRead(conv.id);
    loadList();
  }

  await loadList();

  // Atualiza sozinho enquanto a aba estiver aberta
  chatTimer = setInterval(async () => {
    if (!page.classList.contains("active")) {
      clearInterval(chatTimer);
      return;
    }

    await loadList();
    await loadMessages(false);
  }, 6000);
}

// ==========================================
// LISTA COM ORDEM (▲ ▼), MOSTRAR/ESCONDER E EXCLUIR
// ==========================================
// Caixinhas para esconder um botão ou seção só no celular ou só no computador
function visibilityExtras(item) {
  const onPhone = h("input", { type: "checkbox", checked: Boolean(item.esconder_celular) });
  const onDesktop = h("input", { type: "checkbox", checked: Boolean(item.esconder_computador) });

  onPhone.addEventListener("change", () => { item.esconder_celular = onPhone.checked; });
  onDesktop.addEventListener("change", () => { item.esconder_computador = onDesktop.checked; });

  return h(
    "div",
    { class: "ad-oextra", style: "font-size:11px;gap:18px" },
    h("label", { class: "ad-inline", style: "gap:6px" }, onPhone, "Esconder no celular"),
    h("label", { class: "ad-inline", style: "gap:6px" }, onDesktop, "Esconder no computador")
  );
}

function orderList(items, { removable = () => false, dica = () => "", extra = null, lockLabel = () => false, rowExtra = null } = {}) {
  const box = h("div", {});

  function draw() {
    box.innerHTML = "";

    items.forEach((item, index) => {
      const label = h("input", {
        class: "ad-input",
        type: "text",
        value: item.label || "",
        maxlength: "40",
        readonly: lockLabel(item)
      });

      label.addEventListener("input", () => { item.label = label.value; });

      const visible = h("input", { type: "checkbox", checked: item.visivel !== false });

      visible.addEventListener("change", () => { item.visivel = visible.checked; });

      const up = h("button", { class: "ad-btn ad-btn-ghost ad-btn-small", type: "button", text: "▲", title: "Subir", disabled: index === 0 });
      const down = h("button", { class: "ad-btn ad-btn-ghost ad-btn-small", type: "button", text: "▼", title: "Descer", disabled: index === items.length - 1 });

      up.addEventListener("click", () => {
        [items[index - 1], items[index]] = [items[index], items[index - 1]];
        draw();
      });

      down.addEventListener("click", () => {
        [items[index + 1], items[index]] = [items[index], items[index + 1]];
        draw();
      });

      const row = h(
        "div",
        { class: "ad-orow" },
        h("span", { class: "ad-ohandle", text: "⋮⋮" }),
        label,
        h("label", { class: "ad-inline", style: "font-size:11px;gap:6px" }, visible, "Mostrar"),
        up,
        down
      );

      if (removable(item)) {
        const remove = h("button", { class: "ad-btn ad-btn-danger ad-btn-small", type: "button", text: "Excluir" });

        remove.addEventListener("click", () => {
          if (!confirm(`Excluir "${item.label}"?`)) return;

          const position = items.indexOf(item);

          if (position >= 0) items.splice(position, 1);

          if (typeof extra?.onRemove === "function") extra.onRemove(item);

          draw();
        });

        row.append(remove);
      }

      const wrapper = h("div", { class: "ad-oitem" }, row);

      const hint = dica(item);

      if (hint) wrapper.append(h("div", { class: "ad-odica", text: hint }));

      if (rowExtra) wrapper.append(rowExtra(item));

      if (item.tipo === "link") {
        const url = h("input", {
          class: "ad-input",
          type: "text",
          value: item.url || "",
          placeholder: "Link (ex.: https://instagram.com/mellya ou #produtos)"
        });

        url.addEventListener("input", () => { item.url = url.value.trim(); });

        wrapper.append(h("div", { class: "ad-oextra" }, url));
      }

      box.append(wrapper);
    });
  }

  draw();

  return { box, draw };
}

async function saveSettingsPatch(mutate, button) {
  button.disabled = true;

  try {
    const dados = await loadSettings();

    mutate(dados);

    const { error } = await supabase.from("configuracoes").upsert({ id: 1, dados });

    if (error) throw error;

    toast("Salvo! Atualize a loja (Ctrl + F5) para ver.");
    return true;
  } catch (error) {
    console.error("Erro ao salvar:", error);
    toast("Não foi possível salvar. Confira o SQL do Supabase e o login.", false);
    return false;
  } finally {
    button.disabled = false;
  }
}

// ==========================================
// MENU E BOTÕES
// ==========================================
async function renderMenu() {
  const page = $("#menu");

  page.innerHTML = "";
  page.append(heading("Menu e botões", "Escolha o que aparece no cabeçalho, o texto de cada botão e a ORDEM. Use ▲ ▼ para trocar de lugar."));

  let dados;

  try {
    dados = await loadSettings();
  } catch {
    page.append(sqlError());
    return;
  }

  const menu = clone(Array.isArray(dados.layout.menu) && dados.layout.menu.length ? dados.layout.menu : MENU_PADRAO);
  const icones = clone(Array.isArray(dados.layout.icones) && dados.layout.icones.length ? dados.layout.icones : ICONES_PADRAO);

  const menuList = orderList(menu, {
    rowExtra: visibilityExtras,
    removable: item => item.tipo === "link",
    dica: item => (DICAS[item.id] ? `Este botão ${DICAS[item.id]}.` : "Botão com link criado por você.")
  });

  const iconList = orderList(icones, {
    rowExtra: visibilityExtras,
    dica: item => (DICAS[item.id] ? `Ícone: ${DICAS[item.id]}.` : "")
  });

  // Novo botão com link
  const newLabel = h("input", { class: "ad-input", type: "text", maxlength: "40", placeholder: "Texto do botão (ex.: Instagram)" });
  const newUrl = h("input", { class: "ad-input", type: "text", placeholder: "Link (ex.: https://instagram.com/mellya)" });
  const addButton = h("button", { class: "ad-btn ad-btn-ghost", type: "button", text: "+ Adicionar botão" });

  addButton.addEventListener("click", () => {
    if (!newLabel.value.trim() || !newUrl.value.trim()) {
      toast("Preencha o texto e o link do botão.", false);
      return;
    }

    menu.push({
      id: "l" + Date.now(),
      tipo: "link",
      label: newLabel.value.trim(),
      url: newUrl.value.trim(),
      visivel: true
    });

    newLabel.value = "";
    newUrl.value = "";
    menuList.draw();
  });

  const save = h("button", { class: "ad-btn ad-btn-primary", type: "button", text: "Salvar menu e botões" });
  const reset = h("button", { class: "ad-btn ad-btn-ghost", type: "button", text: "Restaurar padrão" });

  save.addEventListener("click", () => {
    saveSettingsPatch(next => {
      setPath(next, "layout.menu", menu);
      setPath(next, "layout.icones", icones);
    }, save);
  });

  reset.addEventListener("click", async () => {
    if (!confirm("Voltar o menu e os ícones para o padrão?")) return;

    const ok = await saveSettingsPatch(next => {
      setPath(next, "layout.menu", clone(MENU_PADRAO));
      setPath(next, "layout.icones", clone(ICONES_PADRAO));
    }, reset);

    if (ok) renderMenu();
  });

  page.append(
    h(
      "div",
      { class: "ad-stack" },
      h("section", { class: "ad-card" },
        h("h3", { text: "Botões do menu (no meio do cabeçalho)" }),
        h("p", { class: "ad-help", text: "A ordem daqui é a ordem na loja, da esquerda para a direita. Desmarque 'Mostrar' para esconder um botão." }),
        menuList.box,
        h("div", { class: "ad-inline", style: "margin-top:14px" }, newLabel, newUrl, addButton)
      ),
      h("section", { class: "ad-card" },
        h("h3", { text: "Ícones (canto direito do cabeçalho)" }),
        h("p", { class: "ad-help", text: "Conta, favoritos e sacola. Também dá para mudar a ordem e esconder." }),
        iconList.box
      )
    ),
    h("div", { class: "ad-savebar" }, reset, save)
  );
}

// ==========================================
// BLOCOS E MÍDIAS (fotos e vídeos onde você quiser)
// ==========================================
const CAMPOS_BLOCO = [
  { path: "label", label: "Nome interno (só aparece aqui no painel)", tipo: "text" },
  {
    path: "layout",
    label: "Estilo do bloco",
    tipo: "select",
    opcoes: [
      { valor: "galeria", rotulo: "Galeria: várias fotos e vídeos em grade ou em linha" },
      { valor: "lado", rotulo: "Foto/vídeo ao lado do texto" },
      { valor: "fundo", rotulo: "Foto/vídeo de fundo com texto por cima" },
      { valor: "midia", rotulo: "Só foto/vídeo, em tela cheia" },
      { valor: "faixa", rotulo: "Faixa só de texto" }
    ]
  },
  { path: "titulo", label: "Título", tipo: "text" },
  { path: "texto", label: "Texto", tipo: "textarea", wide: true },
  { path: "midia", label: "Foto ou vídeo (para os estilos de 1 foto/vídeo)", tipo: "image", video: true },
  { path: "video_link", label: "Ou link de vídeo do YouTube/Vimeo (vale no lugar da foto/vídeo enviado)", tipo: "text", wide: true },
  { path: "itens", label: "GALERIA: fotos e vídeos (só no estilo Galeria)", tipo: "midias", wide: true },
  { path: "colunas", label: "Galeria: fotos por linha no computador", tipo: "select", opcoes: ["1", "2", "3", "4", "5", "6"] },
  { path: "colunas_celular", label: "Galeria: fotos por linha no celular", tipo: "select", opcoes: ["1", "2", "3"] },
  {
    path: "proporcao",
    label: "Galeria: formato de cada foto",
    tipo: "select",
    opcoes: [
      { valor: "quadrada", rotulo: "Quadrada" },
      { valor: "retrato", rotulo: "Em pé (4:5)" },
      { valor: "paisagem", rotulo: "Deitada (4:3)" },
      { valor: "panoramica", rotulo: "Larga (16:9)" },
      { valor: "original", rotulo: "Tamanho original de cada foto" }
    ]
  },
  { path: "altura_px", label: "Galeria: altura fixa de cada foto (px, 0 = usar o formato)", tipo: "number", min: 0, max: 1200 },
  { path: "largura_pct", label: "Galeria: largura na página (%)", tipo: "number", min: 20, max: 100 },
  { path: "espaco", label: "Galeria: espaço entre as fotos (px)", tipo: "number", min: 0, max: 60 },
  { path: "cantos", label: "Galeria: cantos arredondados (px)", tipo: "number", min: 0, max: 60 },
  {
    path: "encaixe",
    label: "Galeria: como a foto preenche o quadro",
    tipo: "select",
    opcoes: [
      { valor: "cover", rotulo: "Preencher (corta as bordas)" },
      { valor: "contain", rotulo: "Mostrar inteira (pode sobrar espaço)" }
    ]
  },
  { path: "pad_v", label: "Galeria: espaço acima e abaixo (px)", tipo: "number", min: 0, max: 200 },
  { path: "botao_texto", label: "Texto do botão (opcional)", tipo: "text" },
  { path: "botao_link", label: "Link do botão", tipo: "text", dica: "Ex.: #produtos ou https://..." },
  { path: "cor_fundo", label: "Cor do fundo", tipo: "color" },
  { path: "cor_texto", label: "Cor das letras", tipo: "color", dica: "Com foto de fundo, use branco." },
  { path: "altura", label: "Altura mínima (px, 0 = automática)", tipo: "number", min: 0, max: 900 },
  {
    path: "alinhamento",
    label: "Alinhamento do texto",
    tipo: "select",
    opcoes: [{ valor: "centro", rotulo: "Centralizado" }, { valor: "esquerda", rotulo: "À esquerda" }]
  },
  {
    path: "lado_midia",
    label: "Foto/vídeo fica à... (estilo 'ao lado')",
    tipo: "select",
    opcoes: [{ valor: "esquerda", rotulo: "Esquerda" }, { valor: "direita", rotulo: "Direita" }]
  }
];

function newGallery() {
  return {
    id: "g" + Date.now(),
    tipo: "bloco",
    label: "Galeria de fotos",
    visivel: true,
    layout: "galeria",
    titulo: "",
    texto: "",
    itens: [],
    colunas: 3,
    colunas_celular: 2,
    proporcao: "quadrada",
    altura_px: 0,
    largura_pct: 100,
    espaco: 12,
    cantos: 0,
    encaixe: "cover",
    pad_v: 40,
    midia: "",
    video_link: "",
    botao_texto: "",
    botao_link: "",
    cor_fundo: "#FFFFFF",
    cor_texto: "#350C0D",
    altura: 0,
    alinhamento: "centro",
    lado_midia: "esquerda"
  };
}

function newBlock() {
  return {
    id: "b" + Date.now(),
    tipo: "bloco",
    label: "Novo bloco",
    visivel: true,
    layout: "lado",
    titulo: "Título do bloco",
    texto: "",
    midia: "",
    botao_texto: "",
    botao_link: "",
    cor_fundo: "#F4EEE5",
    cor_texto: "#350C0D",
    altura: 0,
    alinhamento: "centro",
    lado_midia: "esquerda"
  };
}

async function renderBlocos() {
  const page = $("#blocos");

  page.innerHTML = "";
  page.append(
    heading("Blocos e mídias", "Monte a página inicial: mude a ordem das seções e crie blocos com foto ou vídeo, texto e botão, sem mexer em código.")
  );

  let dados;

  try {
    dados = await loadSettings();
  } catch {
    page.append(sqlError());
    return;
  }

  const sections = clone(
    Array.isArray(dados.layout.secoes) && dados.layout.secoes.length ? dados.layout.secoes : SECOES_PADRAO
  );

  const editors = new Map();
  const editorsBox = h("div", { class: "ad-stack" });

  function buildEditor(block) {
    const getters = {};
    const grid = h("div", { class: "ad-grid" });

    CAMPOS_BLOCO.forEach(campo => grid.append(renderField(campo, getPath(block, campo.path), getters)));

    const card = h(
      "details",
      { class: "ad-card", open: true },
      h("summary", { style: "cursor:pointer;font-weight:600;color:#350C0D", text: `Bloco: ${block.label || "sem nome"}` }),
      grid
    );

    editors.set(block.id, { card, getters });
    editorsBox.append(card);
  }

  sections.filter(item => item.tipo === "bloco").forEach(buildEditor);

  const list = orderList(sections, {
    rowExtra: visibilityExtras,
    removable: item => item.tipo === "bloco",
    lockLabel: item => item.tipo !== "bloco",
    dica: item => (item.tipo === "bloco" ? "Bloco criado por você (edite mais abaixo)." : `Seção fixa da loja: ${DICAS[item.id === "sobre" ? "sobre_secao" : item.id] || ""}.`),
    extra: {
      onRemove: (item) => {
        const editor = editors.get(item.id);

        if (editor) {
          editor.card.remove();
          editors.delete(item.id);
        }
      }
    }
  });

  const addGallery = h("button", { class: "ad-btn ad-btn-primary", type: "button", text: "+ Galeria de fotos/vídeos logo abaixo do banner" });

  addGallery.addEventListener("click", () => {
    const block = newGallery();
    const bannerIndex = sections.findIndex(item => item.id === "banner");

    sections.splice(bannerIndex >= 0 ? bannerIndex + 1 : 0, 0, block);
    buildEditor(block);
    list.draw();

    editors.get(block.id).card.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  const addButton = h("button", { class: "ad-btn ad-btn-ghost", type: "button", text: "+ Novo bloco de foto/vídeo e texto" });

  addButton.addEventListener("click", () => {
    const block = newBlock();

    sections.push(block);
    buildEditor(block);
    list.draw();

    editors.get(block.id).card.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  const save = h("button", { class: "ad-btn ad-btn-primary", type: "button", text: "Salvar página inicial" });
  const reset = h("button", { class: "ad-btn ad-btn-ghost", type: "button", text: "Restaurar padrão (apaga os blocos)" });

  save.addEventListener("click", async () => {
    save.disabled = true;
    save.textContent = "Salvando...";

    try {
      // lê os campos de cada bloco (e envia foto/vídeo novos)
      for (const block of sections.filter(item => item.tipo === "bloco")) {
        const editor = editors.get(block.id);

        if (!editor) continue;

        for (const [path, getter] of Object.entries(editor.getters)) {
          setPath(block, path, await getter());
        }
      }

      const ok = await saveSettingsPatch(next => setPath(next, "layout.secoes", sections), save);

      if (ok) renderBlocos();
    } catch (error) {
      console.error(error);
      toast("Não foi possível enviar a foto/vídeo ou salvar.", false);
    } finally {
      save.disabled = false;
      save.textContent = "Salvar página inicial";
    }
  });

  reset.addEventListener("click", async () => {
    if (!confirm("Voltar a página inicial ao padrão? Os blocos que você criou serão apagados.")) return;

    const ok = await saveSettingsPatch(next => setPath(next, "layout.secoes", clone(SECOES_PADRAO)), reset);

    if (ok) renderBlocos();
  });

  page.append(
    h(
      "div",
      { class: "ad-stack" },
      h("section", { class: "ad-card" },
        h("h3", { text: "Ordem da página inicial" }),
        h("p", { class: "ad-help", text: "De cima para baixo, como aparece na loja. Use ▲ ▼ para mudar de lugar e 'Mostrar' para esconder uma seção." }),
        list.box,
        h("div", { class: "ad-inline", style: "margin-top:14px" }, addGallery, addButton)
      ),
      editorsBox
    ),
    h("div", { class: "ad-savebar" }, reset, save)
  );
}

// ==========================================
// AVALIAÇÕES (aprovar, recusar ou excluir)
// ==========================================
const reviewStyle = document.createElement("style");

reviewStyle.textContent = `
.ad-rv { background:#fff; border:1px solid var(--line, #EEE7E1); border-radius:10px; padding:18px; }
.ad-rv-head { display:flex; flex-wrap:wrap; gap:6px 12px; align-items:center; margin-bottom:8px; font-size:12px; }
.ad-rv-head .stars { color:#C6A15B; letter-spacing:2px; }
.ad-rv-head small { color:#8B7C79; }
.ad-rv p { font-size:12px; line-height:1.7; white-space:pre-wrap; margin:6px 0; }
.ad-rv-media { display:flex; flex-wrap:wrap; gap:10px; margin:10px 0; }
.ad-rv-media img { width:96px; height:96px; object-fit:cover; border-radius:6px; border:1px solid #E5DCD4; cursor:pointer; }
.ad-rv-media video { width:190px; border-radius:6px; background:#000; }
.ad-rv-actions { display:flex; gap:8px; flex-wrap:wrap; margin-top:10px; }
`;

document.head.appendChild(reviewStyle);

const REVIEW_STATUS = { pendente: "Aguardando aprovação", aprovada: "Aprovada", recusada: "Recusada" };

const isVideoLink = (url) => /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(String(url || ""));

async function updateReviewBadge() {
  const badge = $("#rev-badge");

  if (!badge) return;

  const { count, error } = await supabase
    .from("avaliacoes")
    .select("id", { count: "exact", head: true })
    .eq("status", "pendente");

  if (error) return;

  badge.textContent = count || 0;
  badge.hidden = !count;
}

async function renderAvaliacoes() {
  const page = $("#avaliacoes");

  page.innerHTML = "";
  page.append(
    heading("Avaliações", "Aprove, recuse ou exclua as avaliações enviadas pelos clientes. Só as aprovadas aparecem na loja.")
  );

  const filter = h(
    "select",
    { class: "ad-input" },
    h("option", { value: "pendente", text: "Aguardando aprovação" }),
    h("option", { value: "aprovada", text: "Aprovadas" }),
    h("option", { value: "recusada", text: "Recusadas" }),
    h("option", { value: "", text: "Todas" })
  );

  const refresh = h("button", { class: "ad-btn ad-btn-ghost", type: "button", text: "Atualizar" });
  const box = h("div", { class: "ad-stack" });

  page.append(h("div", { class: "ad-toolbar" }, filter, refresh), box);

  async function load() {
    box.innerHTML = "";

    let query = supabase
      .from("avaliacoes")
      .select("*")
      .order("criado_em", { ascending: false })
      .limit(200);

    if (filter.value) query = query.eq("status", filter.value);

    const [reviews, products] = await Promise.all([query, supabase.from("produtos").select("id,nome")]);

    if (reviews.error) {
      box.append(sqlError());
      return;
    }

    const names = new Map((products.data || []).map(p => [String(p.id), p.nome]));

    if (!reviews.data.length) {
      box.append(h("div", { class: "ad-card ad-empty", text: "Nenhuma avaliação por aqui." }));
      return;
    }

    reviews.data.forEach(review => {
      const media = h("div", { class: "ad-rv-media" });

      (review.midias || []).forEach(url => {
        if (isVideoLink(url)) {
          media.append(h("video", { src: url, controls: true, preload: "metadata", playsinline: true }));
        } else {
          const img = h("img", { src: url, alt: "" });

          img.addEventListener("click", () => window.open(url, "_blank", "noopener"));
          media.append(img);
        }
      });

      const approve = h("button", { class: "ad-btn ad-btn-primary ad-btn-small", type: "button", text: "Aprovar" });
      const refuse = h("button", { class: "ad-btn ad-btn-ghost ad-btn-small", type: "button", text: "Recusar" });
      const remove = h("button", { class: "ad-btn ad-btn-danger ad-btn-small", type: "button", text: "Excluir" });

      const setStatus = async (status) => {
        const { error } = await supabase.from("avaliacoes").update({ status }).eq("id", review.id);

        if (error) {
          toast("Não foi possível atualizar.", false);
          return;
        }

        toast(status === "aprovada" ? "Avaliação aprovada! Já aparece na loja." : "Avaliação recusada.");
        load();
        updateReviewBadge();
      };

      approve.addEventListener("click", () => setStatus("aprovada"));
      refuse.addEventListener("click", () => setStatus("recusada"));

      remove.addEventListener("click", async () => {
        if (!confirm("Excluir esta avaliação e as fotos/vídeos dela?")) return;

        const paths = (review.midias || [])
          .map(url => decodeURIComponent(String(url).split("/avaliacoes/")[1] || ""))
          .filter(Boolean);

        if (paths.length) await supabase.storage.from("avaliacoes").remove(paths);

        const { error } = await supabase.from("avaliacoes").delete().eq("id", review.id);

        if (error) {
          toast("Não foi possível excluir.", false);
          return;
        }

        toast("Avaliação excluída.");
        load();
        updateReviewBadge();
      });

      const actions = h("div", { class: "ad-rv-actions" });

      if (review.status !== "aprovada") actions.append(approve);
      if (review.status !== "recusada") actions.append(refuse);

      actions.append(remove);

      box.append(
        h(
          "article",
          { class: "ad-rv" },
          h(
            "div",
            { class: "ad-rv-head" },
            h("span", { class: "stars", text: "★".repeat(review.nota) + "☆".repeat(5 - review.nota) }),
            h("strong", { text: review.nome }),
            review.compra_verificada ? h("span", { class: "ad-badge pago", text: "Compra verificada" }) : null,
            h("span", { class: `ad-badge ${review.status === "aprovada" ? "pago" : review.status === "recusada" ? "cancelado" : "aguardando_pagamento"}`, text: REVIEW_STATUS[review.status] }),
            h("small", { text: `${names.get(String(review.produto_id)) || "Produto"} · ${dateBR(review.criado_em)}` })
          ),
          review.comentario ? h("p", { text: review.comentario }) : null,
          media,
          actions
        )
      );
    });
  }

  filter.addEventListener("change", load);
  refresh.addEventListener("click", load);

  load();
}

// ==========================================
// VER E EDITAR NO CELULAR
// ==========================================
const GRUPOS_CELULAR = [
  {
    titulo: "Menu e tamanhos no celular",
    ajuda: "Estas opções valem só para telas de celular. A prévia ao lado mostra como a cliente vê.",
    campos: [
      {
        path: "layout.mobile_menu",
        label: "Como fica o menu no celular",
        tipo: "select",
        opcoes: [
          { valor: "linha", rotulo: "Em linha, embaixo da logo" },
          { valor: "botao", rotulo: "Botão ☰ que abre o menu" }
        ]
      },
      { path: "layout.mobile_logo_altura", label: "Altura da logo no celular (px)", tipo: "number", min: 24, max: 100 },
      { path: "layout.mobile_hero_altura", label: "Altura do banner no celular (px)", tipo: "number", min: 120, max: 700 },
      {
        path: "layout.mobile_colunas",
        label: "Joias por linha no celular",
        tipo: "select",
        opcoes: [
          { valor: "1", rotulo: "1 joia por linha (maior)" },
          { valor: "2", rotulo: "2 joias por linha" }
        ]
      },
      { path: "layout.mobile_etiqueta", label: "Tamanho da etiqueta ELEGANCE AND STYLE no celular (%)", tipo: "number", min: 40, max: 130, dica: "100 = normal. 85 = um pouquinho menor. 70 = bem menor." },
      { path: "layout.mobile_espaco_topo", label: "Espaço entre o banner/fotos e o título \"Nossas joias\" no celular (px)", tipo: "number", min: 0, max: 120, dica: "Menor = título mais perto das fotos." },
      { path: "layout.mobile_esconder_faixa", label: "Esconder a faixa do topo no celular", tipo: "checkbox" }
    ]
  },
  {
    titulo: "Letras, botões e fotos no celular",
    ajuda: "Deixe tudo como está (100%) ou ajuste: letras maiores para ler melhor, botões menores para não ocupar a tela, fotos mais altas ou mais baixas.",
    campos: [
      { path: "layout.mobile_texto", label: "Tamanho das letras (%)", tipo: "number", min: 60, max: 160, dica: "100 = normal. 120 = letras maiores. 85 = menores." },
      { path: "layout.mobile_botoes", label: "Tamanho dos botões e ícones (%)", tipo: "number", min: 60, max: 150, dica: "100 = normal. 80 = botões menores." },
      {
        path: "layout.mobile_foto_cartao",
        label: "Formato das fotos na lista de joias",
        tipo: "select",
        opcoes: [
          { valor: "quadrada", rotulo: "Quadrada" },
          { valor: "retrato", rotulo: "Em pé (4:5)" },
          { valor: "paisagem", rotulo: "Deitada (4:3)" },
          { valor: "panoramica", rotulo: "Larga (16:9)" }
        ]
      },
      {
        path: "layout.mobile_foto_produto",
        label: "Formato da foto principal na página da joia",
        tipo: "select",
        opcoes: [
          { valor: "quadrada", rotulo: "Quadrada" },
          { valor: "retrato", rotulo: "Em pé (4:5)" },
          { valor: "paisagem", rotulo: "Deitada (4:3)" },
          { valor: "panoramica", rotulo: "Larga (16:9)" }
        ]
      },
      { path: "layout.mobile_espaco", label: "Espaço acima e abaixo da vitrine (px)", tipo: "number", min: 10, max: 120 }
    ]
  },
  {
    titulo: "Banner só para o celular",
    ajuda: "Se você enviar uma foto ou vídeo aqui, o celular mostra esta em vez da do computador. Imagens mais altas (em pé) ficam melhores no celular. Se deixar vazio, usa a mesma do computador.",
    campos: [
      { path: "imagens.hero_fundo_mobile", label: "Foto ou vídeo do banner no celular", tipo: "image", video: true }
    ]
  }
];

async function renderCelular() {
  const page = $("#celular");

  page.innerHTML = "";
  page.append(
    heading("Ver e editar no celular", "Veja como a loja fica no celular e mude o que for preciso. Clique em Salvar para atualizar a prévia.")
  );

  let dados;

  try {
    dados = await loadSettings();
  } catch {
    page.append(sqlError());
    return;
  }

  const getters = {};
  const forms = h("div", { class: "ad-stack" });

  GRUPOS_CELULAR.forEach(grupo => {
    const grid = h("div", { class: "ad-grid" });

    grupo.campos.forEach(campo => grid.append(renderField(campo, getPath(dados, campo.path), getters)));

    forms.append(
      h("section", { class: "ad-card" },
        h("h3", { text: grupo.titulo }),
        grupo.ajuda ? h("p", { class: "ad-help", text: grupo.ajuda }) : null,
        grid
      )
    );
  });

  forms.append(
    h("section", { class: "ad-card" },
      h("h3", { text: "Esconder só no celular" }),
      h("p", {
        class: "ad-help",
        text: "Para esconder um botão do menu ou uma seção da página inicial apenas no celular, vá em 'Menu e botões' ou 'Blocos e mídias' e marque 'Esconder no celular'."
      })
    )
  );

  const base = storeBase(dados);
  const iframe = h("iframe", { src: base, title: "Prévia da loja no celular" });
  const reload = h("button", { class: "ad-btn ad-btn-ghost", type: "button", text: "Atualizar prévia" });
  const open = h("a", { class: "ad-btn ad-btn-ghost", href: base, target: "_blank", rel: "noopener", text: "Abrir a loja" });

  function reloadPreview() {
    try {
      iframe.contentWindow.location.reload();
    } catch {
      iframe.src = base;
    }
  }

  reload.addEventListener("click", reloadPreview);

  const preview = h(
    "div",
    { class: "ad-phone-box" },
    h("p", { class: "ad-help", text: "Prévia: como a cliente vê no celular. Se aparecer o painel em vez da loja, preencha o Endereço da loja em Configurações." }),
    h("div", { class: "ad-phone" }, iframe),
    h("div", { class: "ad-toolbar", style: "justify-content:center;margin-top:12px" }, reload, open)
  );

  const save = h("button", { class: "ad-btn ad-btn-primary", type: "button", text: "Salvar alterações" });

  save.addEventListener("click", async () => {
    save.disabled = true;

    try {
      const values = {};

      for (const [path, getter] of Object.entries(getters)) values[path] = await getter();

      const ok = await saveSettingsPatch(next => {
        for (const [path, value] of Object.entries(values)) setPath(next, path, value);
      }, save);

      if (ok) setTimeout(reloadPreview, 400);
    } catch (error) {
      console.error(error);
      toast("Não foi possível enviar o arquivo ou salvar.", false);
    } finally {
      save.disabled = false;
    }
  });

  page.append(
    h("div", { class: "ad-celular" }, forms, preview),
    h("div", { class: "ad-savebar" }, save)
  );
}

// ==========================================
// TESTAR FRETE E PAGAMENTO
// ==========================================
const diagStyle = document.createElement("style");

diagStyle.textContent = `
.ad-diag-line { display:flex; gap:12px; align-items:flex-start; padding:10px 0; border-bottom:1px solid #F3ECE6; font-size:12px; }
.ad-diag-line:last-child { border-bottom:0; }
.ad-diag-line > span { width:22px; height:22px; border-radius:50%; display:flex; align-items:center; justify-content:center; flex:none; font-weight:700; color:#fff; }
.ad-diag-line.ok > span { background:#2F6B40; }
.ad-diag-line.bad > span { background:#A52A2A; }
.ad-diag-line small { display:block; margin-top:3px; color:#7A5555; line-height:1.5; }
`;

document.head.appendChild(diagStyle);

function diagLine(ok, title, hint) {
  return h(
    "div",
    { class: `ad-diag-line ${ok ? "ok" : "bad"}` },
    h("span", { text: ok ? "✓" : "✗" }),
    h("div", {}, h("strong", { text: title }), hint ? h("small", { text: hint }) : null)
  );
}

// Lê o erro de uma função do Supabase (status e mensagem)
async function readFunctionError(error) {
  let status = null;
  let message = "";

  try {
    status = error.context.status;
  } catch {
    status = null;
  }

  try {
    const body = await error.context.json();

    message = body.error || body.message || body.msg || "";
  } catch {
    message = "";
  }

  return { status, message };
}

function explainError({ status, message }, name) {
  const text = String(message || "");

  if (status === 404 || /not found/i.test(text)) {
    return `A função "${name}" ainda não existe no Supabase. Vá em Edge Functions → Deploy a new function → Via Editor, use exatamente o nome ${name}, cole o código e clique em Deploy.`;
  }

  if (status === 401 || /jwt/i.test(text)) {
    return `Abra Edge Functions → ${name} → Details e DESLIGUE "Verify JWT" (Enforce JWT Verification). Salve e teste de novo.`;
  }

  if (/CEP de origem/i.test(text)) return "Preencha o CEP de origem em Configurações → SuperFrete: dados do envio e salve.";
  if (/SUPERFRETE_TOKEN|Token do SuperFrete/i.test(text)) return "Crie o segredo SUPERFRETE_TOKEN em Edge Functions → Secrets (cole o token do SuperFrete) e o SUPERFRETE_EMAIL.";
  if (/MP_ACCESS_TOKEN/i.test(text)) return "Crie o segredo MP_ACCESS_TOKEN em Edge Functions → Secrets (Access Token de produção do Mercado Pago).";
  if (/SITE_URL/i.test(text)) return "Crie o segredo SITE_URL em Edge Functions → Secrets com o endereço do seu site, começando com https:// e sem a barra no final.";
  if (/recusou o token/i.test(text)) return "Copie de novo o Access Token de PRODUÇÃO no Mercado Pago (Credenciais) e atualize o segredo MP_ACCESS_TOKEN.";
  if (/Pedido não encontrado/i.test(text)) return "A função está no ar, mas é a versão antiga (sem o teste). Atualize o código dela com o arquivo supabase-edge-criar-pagamento.ts novo e clique em Deploy.";

  if (status === 502) {
    return "O SuperFrete recusou o pedido. Confira se o token está certo e ativo e se os CEPs são válidos. Os detalhes aparecem em Edge Functions → calcular-frete → Logs.";
  }

  if (status === null) {
    const address = `${supabase.supabaseUrl || "https://SEU-PROJETO.supabase.co"}/functions/v1/${name}`;

    return `Não foi possível falar com a função "${name}". Acontece quando (1) ela não foi publicada com esse nome exato, ou (2) o "Verify JWT" ainda está LIGADO. Teste: abra ${address} em outra aba. Se aparecer NOT_FOUND, falta publicar a função. Se aparecer 401 ou "Missing authorization header", desligue o Verify JWT (Edge Functions → ${name} → Details) e salve. Se aparecer qualquer outra mensagem (por exemplo "Erro ao calcular o frete"), a função está no ar e o problema é outro.`;
  }

  return "Veja a mensagem acima. Se não entender, me mande esta tela.";
}

async function renderDiagnostico() {
  const page = $("#diagnostico");

  page.innerHTML = "";
  page.append(
    heading("Testar frete e pagamento", "Confira se o SuperFrete e o Mercado Pago estão funcionando. Cada teste mostra a mensagem exata do erro e o que fazer.")
  );

  let dados;

  try {
    dados = await loadSettings();
  } catch {
    page.append(sqlError());
    return;
  }

  const cepOrigin = String(dados.frete.cep_origem || "").replace(/\D/g, "");

  // 1) o que está salvo
  const saved = h(
    "section",
    { class: "ad-card" },
    h("h3", { text: "1. O que está salvo no painel" }),
    diagLine(dados.frete.modo === "superfrete", `Frete calculado pelo SuperFrete: ${dados.frete.modo === "superfrete" ? "ligado" : "desligado (modo fixo)"}`,
      "Em Configurações → Frete, escolha 'superfrete' e clique em Salvar."),
    diagLine(cepOrigin.length === 8, `CEP de onde você envia: ${dados.frete.cep_origem || "vazio"}`,
      "Preencha em Configurações → SuperFrete: dados do envio."),
    diagLine(Boolean(dados.pagamento.mercadopago_ativo), `Mercado Pago: ${dados.pagamento.mercadopago_ativo ? "ligado" : "desligado"}`,
      "Em Configurações → Mercado Pago, marque 'Ligar pagamento pelo Mercado Pago' e clique em Salvar."),
    diagLine(Boolean(String(dados.pagamento.pix_chave || "").trim()), `Chave Pix direta: ${String(dados.pagamento.pix_chave || "").trim() ? "preenchida" : "vazia (opcional)"}`,
      "Opcional. Em Configurações → Pagamento por Pix."),
    diagLine(Boolean(String(dados.contato.whatsapp || "").replace(/\D/g, "")), `WhatsApp: ${dados.contato.whatsapp || "vazio"}`,
      "Preencha em Configurações → Contato para aparecerem os botões de mensagem.")
  );

  // 2) testar frete
  const cepInput = h("input", { class: "ad-input", type: "text", placeholder: "CEP de destino (ex.: 01310-100)", value: "01310100", style: "max-width:220px" });
  const shippingButton = h("button", { class: "ad-btn ad-btn-primary", type: "button", text: "Testar frete" });
  const shippingResult = h("div", { style: "margin-top:12px" });

  shippingButton.addEventListener("click", async () => {
    shippingButton.disabled = true;
    shippingResult.innerHTML = "";
    shippingResult.append(h("p", { class: "ad-help", text: "Consultando o SuperFrete..." }));

    const { data, error } = await supabase.functions.invoke("calcular-frete", {
      body: { cep: cepInput.value, quantidade: 1 }
    });

    shippingButton.disabled = false;
    shippingResult.innerHTML = "";

    if (error || !data || !Array.isArray(data.opcoes)) {
      const info = await readFunctionError(error || {});

      shippingResult.append(
        diagLine(false, info.message || "A função não respondeu como esperado.", explainError(info, "calcular-frete"))
      );
      return;
    }

    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const badIds = data.opcoes.filter(option => !uuid.test(String(option.id)));

    if (badIds.length > 0) {
      shippingResult.append(
        diagLine(
          false,
          `O SuperFrete respondeu, mas os códigos das opções estão no formato errado (por exemplo "${badIds[0].id}"). Por isso, ao finalizar a compra, aparece "invalid input syntax for type uuid".`,
          "Troque o código da função calcular-frete pelo arquivo supabase-edge-calcular-frete.ts (Edge Functions → calcular-frete → Code → colar → Deploy). Confira também se você rodou o supabase-parte2.sql (cria a tabela cotacoes_frete)."
        )
      );
    } else {
      shippingResult.append(diagLine(true, "SuperFrete respondeu e os códigos das opções estão corretos. Estas são as opções que a cliente vê:"));
    }

    data.opcoes.forEach(option => {
      shippingResult.append(
        h("p", { style: "font-size:12px;margin:6px 0 0 34px", text: `${option.servico} — R$ ${Number(option.valor).toFixed(2).replace(".", ",")}${option.prazo ? " — " + option.prazo : ""}` })
      );
    });
  });

  const shipping = h(
    "section",
    { class: "ad-card" },
    h("h3", { text: "2. Testar o frete (SuperFrete)" }),
    h("p", { class: "ad-help", text: "Digite um CEP de destino e clique em Testar. Funciona só depois de criar a função calcular-frete e os segredos no Supabase." }),
    h("div", { class: "ad-inline" }, cepInput, shippingButton),
    shippingResult
  );

  // 3) testar Mercado Pago
  const mpButton = h("button", { class: "ad-btn ad-btn-primary", type: "button", text: "Testar Mercado Pago" });
  const hookButton = h("button", { class: "ad-btn ad-btn-ghost", type: "button", text: "Testar aviso automático (webhook)" });
  const mpResult = h("div", { style: "margin-top:12px" });

  mpButton.addEventListener("click", async () => {
    mpButton.disabled = true;
    mpResult.innerHTML = "";
    mpResult.append(h("p", { class: "ad-help", text: "Falando com o Mercado Pago..." }));

    const { data, error } = await supabase.functions.invoke("criar-pagamento", { body: { teste: true } });

    mpButton.disabled = false;
    mpResult.innerHTML = "";

    if (error || !data || data.ok !== true) {
      const info = await readFunctionError(error || {});

      mpResult.append(
        diagLine(false, info.message || "A função não respondeu como esperado.", explainError(info, "criar-pagamento"))
      );
      return;
    }

    mpResult.append(
      diagLine(true, `Conectado ao Mercado Pago (conta: ${data.conta}).`),
      diagLine(true, `Endereço do site configurado: ${data.site}`)
    );
  });

  hookButton.addEventListener("click", async () => {
    hookButton.disabled = true;

    const { error } = await supabase.functions.invoke("mp-webhook", { body: {} });

    hookButton.disabled = false;

    if (error) {
      const info = await readFunctionError(error);

      mpResult.append(diagLine(false, "A função mp-webhook não respondeu.", explainError(info, "mp-webhook")));
      return;
    }

    mpResult.append(diagLine(true, "A função mp-webhook está no ar e pronta para receber o aviso de pagamento."));
  });

  const mercado = h(
    "section",
    { class: "ad-card" },
    h("h3", { text: "3. Testar o Mercado Pago" }),
    h("p", { class: "ad-help", text: "Confere o token e o endereço do site, e se a função do aviso automático está no ar. Não cobra nada." }),
    h("div", { class: "ad-inline" }, mpButton, hookButton),
    mpResult
  );

  page.append(h("div", { class: "ad-stack" }, saved, shipping, mercado));
}

// ==========================================
// ABRIR CADA ÁREA
// ==========================================
const LOADERS = {
  mensagens: renderMensagens,
  diagnostico: renderDiagnostico,
  celular: renderCelular,
  avaliacoes: renderAvaliacoes,
  menu: renderMenu,
  blocos: renderBlocos
};

function hook(button, page) {
  button.addEventListener("click", () => {
    if (page !== "mensagens") clearInterval(chatTimer);

    if (LOADERS[page]) LOADERS[page]();
  });
}

document.querySelectorAll(".menu-item").forEach(button => hook(button, button.dataset.page));
document.querySelectorAll("[data-go]").forEach(button => hook(button, button.dataset.go));

// Número de mensagens novas no menu
supabase.auth.onAuthStateChange((event, session) => {
  if (session) {
    setTimeout(updateBadge, 0);
    setTimeout(updateReviewBadge, 0);
  }
});

setInterval(() => {
  supabase.auth.getSession().then(({ data }) => {
    if (data.session) {
      updateBadge();
      updateReviewBadge();
    }
  });
}, 30000);


// ==========================================
// PAINEL NO CELULAR (menu ☰, botões grandes, formulários em uma coluna)
// ==========================================
const mobileStyle = document.createElement("style");

mobileStyle.textContent = `
.ad-celular {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 420px;
  gap: 20px;
  align-items: start;
}

.ad-phone-box { position: sticky; top: 16px; }

.ad-phone {
  width: 390px;
  max-width: 100%;
  height: 760px;
  margin: 0 auto;
  border: 10px solid #1F1F1F;
  border-radius: 36px;
  overflow: hidden;
  background: #fff;
  box-shadow: 0 14px 40px rgba(0, 0, 0, .25);
}

.ad-phone iframe { width: 100%; height: 100%; border: 0; }

.admin-menu-toggle { display: none; }
.admin-backdrop { display: none; }

@media (max-width: 1100px) {
  .ad-celular { grid-template-columns: 1fr; }
  .ad-phone-box { position: static; }
  .ad-phone { height: 640px; }
}

@media (max-width: 800px) {
  body { overflow-x: hidden; }

  .admin-menu-toggle {
    display: flex;
    position: fixed;
    top: 12px;
    left: 12px;
    z-index: 1300;
    width: 46px;
    height: 46px;
    align-items: center;
    justify-content: center;
    border: 0;
    border-radius: 12px;
    background: #350C0D;
    color: #fff;
    font-size: 22px;
    box-shadow: 0 4px 14px rgba(0, 0, 0, .25);
  }

  .admin-layout { display: block !important; }

  .admin-layout .sidebar {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    width: 280px !important;
    min-width: 0 !important;
    height: 100vh;
    min-height: 100vh !important;
    z-index: 1250;
    padding: 24px 16px !important;
    overflow-y: auto;
    transform: translateX(-105%);
    transition: transform .25s ease;
  }

  .admin-layout.menu-open .sidebar { transform: none; }

  .admin-layout.menu-open .admin-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 1200;
    background: rgba(0, 0, 0, .5);
  }

  .admin-layout .menu-label,
  .admin-layout .sidebar-bottom { display: block !important; }

  .admin-layout .menu {
    display: grid !important;
    overflow: visible !important;
    margin-top: 0 !important;
  }

  .admin-layout .menu-item {
    width: 100%;
    flex: none !important;
    padding: 14px 13px !important;
  }

  .admin-layout .menu-item span { font-size: 13px !important; }

  .main-content { padding: 0 14px 28px !important; }

  .topbar {
    min-height: 74px !important;
    padding-left: 58px;
    margin-bottom: 20px !important;
  }

  .topbar h1 { font-size: 24px !important; }

  .admin-profile { display: flex !important; }
  .admin-profile > div:not(.profile-circle) { display: none; }

  .section-heading {
    flex-direction: column;
    align-items: flex-start !important;
  }

  .ad-grid { grid-template-columns: 1fr; }

  .ad-field input,
  .ad-field select,
  .ad-field textarea,
  .ad-input,
  .product-form-card input,
  .product-form-card textarea,
  .login-card input { font-size: 16px !important; }

  .ad-btn { min-height: 42px; }
  .ad-savebar .ad-btn { flex: 1 1 auto; }
  .ad-toolbar .ad-input { max-width: none; width: 100%; }

  .product-modal { padding: 0 !important; }

  .product-form-card {
    max-height: 100vh !important;
    height: 100vh;
    border-radius: 0 !important;
  }
}
`;

document.head.appendChild(mobileStyle);

(function setupMobileMenu() {
  const layout = document.querySelector(".admin-layout");

  if (!layout) return;

  const toggle = h("button", {
    class: "admin-menu-toggle",
    type: "button",
    "aria-label": "Abrir menu",
    text: "☰"
  });

  const backdrop = h("div", { class: "admin-backdrop" });

  const setOpen = (open) => {
    layout.classList.toggle("menu-open", open);
    toggle.textContent = open ? "✕" : "☰";
  };

  toggle.addEventListener("click", () => setOpen(!layout.classList.contains("menu-open")));
  backdrop.addEventListener("click", () => setOpen(false));

  // escolher uma área fecha o menu
  layout.querySelectorAll(".menu-item, .quick-card").forEach(item => {
    item.addEventListener("click", () => setOpen(false));
  });

  layout.append(toggle, backdrop);
})();


// ==========================================
// TAMANHO DAS IMAGENS NO PAINEL (vale só neste aparelho)
// ==========================================
const imageSizeStyle = document.createElement("style");

imageSizeStyle.textContent = `
.ad-imgsize { display:flex; align-items:center; gap:6px; font-size:11px; color:#8B7C79; }
.ad-imgsize select { padding:6px 8px; border:1px solid #E5DCD4; border-radius:6px; background:#fff; font-size:12px; color:#350C0D; }

body[data-img="p"] .products-list { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)) !important; gap: 12px !important; }
body[data-img="p"] .product-card img { height: 100px !important; }
body[data-img="p"] .gallery-item img, body[data-img="p"] .gallery-item video { height: 62px !important; }
body[data-img="p"] .ad-midia img, body[data-img="p"] .ad-midia video, body[data-img="p"] .ad-midia .embed { height: 60px !important; }
body[data-img="p"] .ad-img-preview { width: 52px !important; height: 52px !important; }
body[data-img="p"] .ad-rv-media img { width: 60px !important; height: 60px !important; }
body[data-img="p"] .ad-rv-media video { width: 130px !important; }

body[data-img="m"] .products-list { grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)) !important; }
body[data-img="m"] .product-card img { height: 150px !important; }
body[data-img="m"] .gallery-item img, body[data-img="m"] .gallery-item video { height: 80px !important; }
body[data-img="m"] .ad-midia img, body[data-img="m"] .ad-midia video, body[data-img="m"] .ad-midia .embed { height: 76px !important; }
body[data-img="m"] .ad-img-preview { width: 68px !important; height: 68px !important; }
body[data-img="m"] .ad-rv-media img { width: 78px !important; height: 78px !important; }
body[data-img="m"] .ad-rv-media video { width: 160px !important; }
`;

document.head.appendChild(imageSizeStyle);

(function setupImageSize() {
  const profile = document.querySelector(".admin-profile");

  if (!profile) return;

  let saved = null;

  try {
    saved = localStorage.getItem("admin_img_size");
  } catch {
    saved = null;
  }

  // sem escolha: celular e tablet começam com imagens médias, computador com grandes
  const initial = saved || (window.innerWidth <= 1100 ? "m" : "g");

  const select = h(
    "select",
    { "aria-label": "Tamanho das imagens no painel" },
    h("option", { value: "p", text: "Pequenas" }),
    h("option", { value: "m", text: "Médias" }),
    h("option", { value: "g", text: "Grandes" })
  );

  const apply = (value) => {
    document.body.dataset.img = value;
    select.value = value;
  };

  select.addEventListener("change", () => {
    apply(select.value);

    try {
      localStorage.setItem("admin_img_size", select.value);
    } catch {
      // ignora
    }
  });

  apply(initial);

  profile.prepend(h("label", { class: "ad-imgsize" }, "Imagens", select));
})();
