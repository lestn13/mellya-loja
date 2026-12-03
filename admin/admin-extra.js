import { supabase } from "./supabase.js";
import {
  h, $, toast, heading, dateBR, sqlError,
  loadSettings, setPath, getPath, renderField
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
    h("p", { class: "ad-empty", text: "Escolha uma conversa ao lado." })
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
function orderList(items, { removable = () => false, dica = () => "", extra = null, lockLabel = () => false } = {}) {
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
    removable: item => item.tipo === "link",
    dica: item => (DICAS[item.id] ? `Este botão ${DICAS[item.id]}.` : "Botão com link criado por você.")
  });

  const iconList = orderList(icones, {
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
      { valor: "lado", rotulo: "Foto/vídeo ao lado do texto" },
      { valor: "fundo", rotulo: "Foto/vídeo de fundo com texto por cima" },
      { valor: "midia", rotulo: "Só foto/vídeo, em tela cheia" },
      { valor: "faixa", rotulo: "Faixa só de texto" }
    ]
  },
  { path: "titulo", label: "Título", tipo: "text" },
  { path: "texto", label: "Texto", tipo: "textarea", wide: true },
  { path: "midia", label: "Foto ou vídeo", tipo: "image", video: true },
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
        h("div", { style: "margin-top:14px" }, addButton)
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
// ABRIR CADA ÁREA
// ==========================================
const LOADERS = {
  mensagens: renderMensagens,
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
