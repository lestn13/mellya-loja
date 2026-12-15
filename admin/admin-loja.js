import { supabase } from "./supabase.js";

// ==========================================
// UTILIDADES
// ==========================================
const $ = (selector, root = document) => root.querySelector(selector);

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);

  for (const [key, value] of Object.entries(props || {})) {
    if (value === false || value == null) continue;

    if (key === "class") el.className = value;
    else if (key === "text") el.textContent = value;
    else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (value === true) el.setAttribute(key, "");
    else el.setAttribute(key, value);
  }

  kids.flat().forEach(kid => {
    if (kid != null && kid !== false) el.append(kid);
  });

  return el;
}

const money = (value) =>
  Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const dateBR = (value) =>
  new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

function heading(title, description) {
  return h(
    "div",
    { class: "section-heading" },
    h("div", {}, h("h2", { text: title }), h("p", { text: description }))
  );
}

function toast(message, ok = true) {
  const box = h("div", { class: `ad-toast ${ok ? "ok" : "bad"}`, text: message });

  document.body.appendChild(box);

  setTimeout(() => box.remove(), 3600);
}

function whatsappFor(phone, text = "") {
  let number = String(phone || "").replace(/\D/g, "");

  if (!number) return null;
  if (number.length <= 11) number = "55" + number;

  return `https://wa.me/${number}${text ? "?text=" + encodeURIComponent(text) : ""}`;
}

function sqlError() {
  return h("div", { class: "ad-card ad-error" },
    h("strong", { text: "Não foi possível carregar esta área." }),
    h("p", { text: "Confira se você rodou o arquivo SQL no Supabase e se está logada no painel." })
  );
}

// ==========================================
// ESTILOS
// ==========================================
const style = document.createElement("style");

style.textContent = `
.ad-card {
  background: #fff;
  border: 1px solid var(--line, #EEE7E1);
  border-radius: 10px;
  padding: 22px;
}

.ad-card h3 {
  font-family: "Cormorant Garamond", serif;
  font-size: 23px;
  font-weight: 500;
  color: var(--wine, #350C0D);
  margin-bottom: 6px;
}

.ad-help {
  color: var(--muted, #8B7C79);
  font-size: 11px;
  line-height: 1.6;
  margin-bottom: 14px;
}

.ad-error { border-color: #E9C5C5; background: #FFF8F8; }
.ad-error p { margin-top: 6px; font-size: 12px; color: #7A5555; }

.ad-stack { display: grid; gap: 16px; }

.ad-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 14px 18px;
  margin-top: 14px;
}

.ad-field { display: block; }
.ad-field.wide { grid-column: 1 / -1; }

.ad-field > span {
  display: block;
  font-size: 11px;
  font-weight: 600;
  color: #655653;
  margin-bottom: 6px;
}

.ad-field small {
  display: block;
  margin-top: 5px;
  font-size: 10px;
  line-height: 1.5;
  color: var(--muted, #8B7C79);
}

.ad-field input[type="text"],
.ad-field input[type="number"],
.ad-field input[type="date"],
.ad-field input[type="email"],
.ad-field textarea,
.ad-field select,
.ad-input {
  width: 100%;
  padding: 11px 12px;
  border: 1px solid #E5DCD4;
  border-radius: 6px;
  background: #FFFEFD;
  color: #332526;
  font-family: Montserrat, sans-serif;
  font-size: 12px;
  outline: none;
}

.ad-field input:focus,
.ad-field textarea:focus,
.ad-field select:focus,
.ad-input:focus { border-color: #C6A15B; }

.ad-color {
  display: flex;
  align-items: center;
  gap: 10px;
  border: 1px solid #E5DCD4;
  border-radius: 6px;
  padding: 6px 10px;
}

.ad-color input[type="color"] {
  width: 34px;
  height: 30px;
  border: 0;
  background: none;
  padding: 0;
  cursor: pointer;
}

.ad-color code { font-size: 11px; color: #8B7C79; }

.ad-check {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  padding-top: 24px;
}

.ad-check input { width: 18px; height: 18px; }

.ad-img-box {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.ad-img-preview {
  width: 84px;
  height: 84px;
  object-fit: cover;
  border: 1px solid #E5DCD4;
  border-radius: 6px;
  background: #F4EEE5;
}

.ad-btn {
  border: 0;
  border-radius: 6px;
  padding: 11px 18px;
  font-size: 11px;
  cursor: pointer;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.ad-btn-primary { background: #350C0D; color: #fff; }
.ad-btn-primary:disabled { opacity: .55; cursor: not-allowed; }
.ad-btn-ghost { background: #F4EEE5; color: #350C0D; }
.ad-btn-danger { background: #F8E8E8; color: #A52A2A; }
.ad-btn-small { padding: 7px 12px; font-size: 10px; }

.ad-savebar {
  position: sticky;
  bottom: 0;
  z-index: 20;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 18px;
  padding: 14px 0;
  background: linear-gradient(to top, #FAF8F5 70%, transparent);
}

.ad-toolbar {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  align-items: center;
  margin-bottom: 16px;
}

.ad-toolbar .ad-input { max-width: 260px; }

.ad-inline { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.ad-inline .ad-input { flex: 1; min-width: 200px; }

.ad-row {
  display: grid;
  grid-template-columns: 1fr 90px auto auto;
  gap: 10px;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid #F3ECE6;
}

.ad-row:last-child { border-bottom: 0; }
.ad-row-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.ad-row small { color: var(--muted, #8B7C79); font-size: 10px; display: block; margin-top: 3px; }

.ad-row-cupom { grid-template-columns: 1fr auto auto; }

.ad-badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 10px;
  background: #F4EEE5;
  color: #350C0D;
}

.ad-badge.aguardando_pagamento { background: #FBF0D9; color: #8A6410; }
.ad-badge.pago, .ad-badge.preparando { background: #E4F1E6; color: #2F6B40; }
.ad-badge.enviado { background: #E3ECF7; color: #2D5B8F; }
.ad-badge.entregue { background: #EAE4F4; color: #5A3E8F; }
.ad-badge.cancelado { background: #F8E8E8; color: #A52A2A; }

.ad-order {
  background: #fff;
  border: 1px solid var(--line, #EEE7E1);
  border-radius: 10px;
}

.ad-order summary {
  list-style: none;
  cursor: pointer;
  display: grid;
  grid-template-columns: auto 1fr auto auto;
  gap: 14px;
  align-items: center;
  padding: 16px 18px;
}

.ad-order summary::-webkit-details-marker { display: none; }
.ad-order summary strong { color: #350C0D; }
.ad-order summary small { display: block; color: #8B7C79; font-size: 10px; margin-top: 3px; }
.ad-order[open] summary { border-bottom: 1px solid #F3ECE6; }

.ad-order-body {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  padding: 18px;
}

.ad-order-body h4 {
  font-size: 11px;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  color: #8B7C79;
  margin-bottom: 8px;
}

.ad-order-body p, .ad-order-body li { font-size: 12px; line-height: 1.7; }
.ad-order-body ul { list-style: none; }
.ad-order-line { display: flex; justify-content: space-between; gap: 10px; }

.ad-table-wrap { overflow-x: auto; }

.ad-table { width: 100%; border-collapse: collapse; font-size: 12px; }

.ad-table th {
  text-align: left;
  font-size: 10px;
  letter-spacing: 1.2px;
  text-transform: uppercase;
  color: #8B7C79;
  font-weight: 600;
  padding: 10px 12px;
  border-bottom: 1px solid #EEE7E1;
}

.ad-table td { padding: 12px; border-bottom: 1px solid #F5EFE9; }

.ad-toast {
  position: fixed;
  left: 50%;
  bottom: 28px;
  transform: translateX(-50%);
  z-index: 99999;
  padding: 13px 22px;
  border-radius: 8px;
  font-size: 12px;
  color: #fff;
  box-shadow: 0 8px 30px rgba(0,0,0,.2);
}

.ad-toast.ok { background: #350C0D; }
.ad-toast.bad { background: #A52A2A; }

.ad-empty { text-align: center; padding: 40px 10px; color: #8B7C79; font-size: 12px; }

@media (max-width: 760px) {
  .ad-row { grid-template-columns: 1fr 1fr; }
  .ad-row-cupom { grid-template-columns: 1fr; }
  .ad-order summary { grid-template-columns: 1fr auto; }
  .ad-order-body { grid-template-columns: 1fr; }
}
`;

document.head.appendChild(style);

// ==========================================
// VISÃO GERAL
// ==========================================
async function loadStats() {
  const cards = document.querySelectorAll("#inicio .stat-card");

  if (cards.length < 4) return;

  const [products, orders] = await Promise.all([
    supabase.from("produtos").select("estoque"),
    supabase.from("pedidos").select("cliente_email,status,total")
  ]);

  const productRows = products.data || [];
  const orderRows = orders.error ? [] : (orders.data || []);

  const set = (index, value, small) => {
    cards[index].querySelector("strong").textContent = value;

    if (small) cards[index].querySelector("small").textContent = small;
  };

  const paid = orderRows
    .filter(o => ["pago", "preparando", "enviado", "entregue"].includes(o.status))
    .reduce((sum, o) => sum + Number(o.total), 0);

  const waiting = orderRows.filter(o => o.status === "aguardando_pagamento").length;

  set(0, productRows.length);
  set(1, orderRows.length, `${waiting} aguardando pagamento`);
  set(
    2,
    new Set(orderRows.map(o => String(o.cliente_email).toLowerCase())).size,
    `Vendas confirmadas: ${money(paid)}`
  );
  set(3, productRows.reduce((sum, p) => sum + (Number(p.estoque) || 0), 0));
}

// ==========================================
// CATEGORIAS
// ==========================================
async function renderCategorias() {
  const page = $("#categorias");

  page.innerHTML = "";
  page.append(heading("Categorias", "Crie e organize as coleções que aparecem no menu da loja."));

  const [cats, prods] = await Promise.all([
    supabase.from("categorias").select("*").order("ordem").order("nome"),
    supabase.from("produtos").select("categoria")
  ]);

  if (cats.error) {
    page.append(sqlError());
    return;
  }

  const counts = {};

  (prods.data || []).forEach(p => {
    if (p.categoria) counts[p.categoria] = (counts[p.categoria] || 0) + 1;
  });

  const rows = cats.data || [];

  const nameInput = h("input", {
    class: "ad-input",
    type: "text",
    maxlength: "40",
    placeholder: "Nome da nova categoria (ex.: Brincos)",
    required: true
  });

  const addForm = h(
    "form",
    { class: "ad-card ad-inline" },
    nameInput,
    h("button", { class: "ad-btn ad-btn-primary", type: "submit", text: "+ Criar categoria" })
  );

  addForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const nome = nameInput.value.trim();

    if (!nome) return;

    const nextOrder = rows.length ? Math.max(...rows.map(r => r.ordem)) + 1 : 1;

    const { error } = await supabase.from("categorias").insert({ nome, ordem: nextOrder });

    if (error) {
      toast(error.code === "23505" ? "Essa categoria já existe." : "Não foi possível criar.", false);
      return;
    }

    toast("Categoria criada!");
    renderCategorias();
  });

  const list = h("div", { class: "ad-card" });

  if (rows.length === 0) {
    list.append(h("p", { class: "ad-empty", text: "Nenhuma categoria ainda. Crie a primeira acima (ex.: Colares, Brincos, Pulseiras)." }));
  }

  rows.forEach(cat => {
    const name = h("input", { class: "ad-input", type: "text", value: cat.nome, maxlength: "40" });
    const order = h("input", { class: "ad-input", type: "number", value: String(cat.ordem), title: "Ordem no menu" });
    const visible = h("input", { type: "checkbox", checked: cat.ativo });

    const save = h("button", { class: "ad-btn ad-btn-primary ad-btn-small", type: "button", text: "Salvar" });
    const remove = h("button", { class: "ad-btn ad-btn-danger ad-btn-small", type: "button", text: "Excluir" });

    save.addEventListener("click", async () => {
      const novoNome = name.value.trim();

      if (!novoNome) return;

      const { error } = await supabase
        .from("categorias")
        .update({ nome: novoNome, ordem: Number(order.value) || 0, ativo: visible.checked })
        .eq("id", cat.id);

      if (error) {
        toast("Não foi possível salvar.", false);
        return;
      }

      // Se mudou o nome, acompanha nos produtos
      if (novoNome !== cat.nome) {
        await supabase.from("produtos").update({ categoria: novoNome }).eq("categoria", cat.nome);
      }

      toast("Categoria salva!");
      renderCategorias();
    });

    remove.addEventListener("click", async () => {
      if (!confirm(`Excluir a categoria "${cat.nome}"? Os produtos continuam cadastrados.`)) return;

      const { error } = await supabase.from("categorias").delete().eq("id", cat.id);

      if (error) {
        toast("Não foi possível excluir.", false);
        return;
      }

      toast("Categoria excluída.");
      renderCategorias();
    });

    list.append(
      h(
        "div",
        { class: "ad-row" },
        h("div", {}, name, h("small", { text: `${counts[cat.nome] || 0} produto(s)` })),
        order,
        h("label", { class: "ad-inline", style: "font-size:11px;gap:6px" }, visible, "Visível"),
        h("div", { class: "ad-row-actions" }, save, remove)
      )
    );
  });

  page.append(h("div", { class: "ad-stack" }, addForm, list));
}

// ==========================================
// PEDIDOS
// ==========================================
const STATUS = {
  aguardando_pagamento: "Aguardando pagamento",
  pago: "Pagamento confirmado",
  preparando: "Preparando",
  pronto_retirada: "Pronto para retirada",
  enviado: "Enviado",
  entregue: "Entregue",
  cancelado: "Cancelado"
};

function orderCard(order, reload) {
  const address = order.endereco || {};
  const items = Array.isArray(order.itens) ? order.itens : [];

  const statusSelect = h(
    "select",
    { class: "ad-input" },
    ...Object.entries(STATUS).map(([value, label]) =>
      h("option", { value, text: label, selected: value === order.status })
    )
  );

  const carrier = h("input", { class: "ad-input", type: "text", placeholder: "Transportadora (ex.: Correios)", value: order.transportadora || "" });
  const code = h("input", { class: "ad-input", type: "text", placeholder: "Código de rastreio", value: order.codigo_rastreio || "" });
  const link = h("input", { class: "ad-input", type: "text", placeholder: "Link de rastreio (opcional)", value: order.link_rastreio || "" });

  const save = h("button", { class: "ad-btn ad-btn-primary", type: "button", text: "Salvar pedido" });

  save.addEventListener("click", async () => {
    save.disabled = true;

    const history = Array.isArray(order.historico) ? [...order.historico] : [];
    const now = new Date().toISOString();

    if (statusSelect.value !== order.status) {
      history.push({ status: statusSelect.value, data: now, texto: STATUS[statusSelect.value] });
    }

    if (code.value.trim() && code.value.trim() !== (order.codigo_rastreio || "")) {
      history.push({
        status: statusSelect.value,
        data: now,
        texto: `Código de rastreio informado: ${code.value.trim()}`
      });
    }

    const { error } = await supabase
      .from("pedidos")
      .update({
        status: statusSelect.value,
        transportadora: carrier.value.trim() || null,
        codigo_rastreio: code.value.trim() || null,
        link_rastreio: link.value.trim() || null,
        historico: history
      })
      .eq("id", order.id);

    save.disabled = false;

    if (error) {
      toast("Não foi possível salvar o pedido.", false);
      return;
    }

    toast("Pedido atualizado!");
    reload();
  });

  const chat = whatsappFor(
    order.cliente_telefone,
    `Olá, ${order.cliente_nome.split(" ")[0]}! Sobre o seu pedido #${order.numero} na Mellya:`
  );

  const itemList = h("ul", {});

  items.forEach(item => {
    itemList.append(
      h(
        "li",
        { class: "ad-order-line" },
        h("span", { text: `${item.quantidade}× ${item.nome}${[item.cor, item.tamanho].filter(Boolean).length ? ` (${[item.cor, item.tamanho].filter(Boolean).join(", ")})` : ""}` }),
        h("span", { text: money(item.preco * item.quantidade) })
      )
    );
  });

  const addressText = [
    `${address.rua || ""}, ${address.numero || ""}${address.complemento ? " - " + address.complemento : ""}`,
    `${address.bairro || ""} - ${address.cidade || ""}/${address.uf || ""}`,
    `CEP ${address.cep || ""}`
  ];

  const historyList = h("ul", {});

  [...(order.historico || [])].reverse().forEach(entry => {
    historyList.append(
      h("li", {}, h("small", { text: dateBR(entry.data) + " — " }), entry.texto || STATUS[entry.status] || "")
    );
  });

  return h(
    "details",
    { class: "ad-order" },
    h(
      "summary",
      {},
      h("strong", { text: `#${order.numero}` }),
      h("div", {}, order.cliente_nome, h("small", { text: dateBR(order.criado_em) })),
      h("strong", { text: money(order.total) }),
      h("span", { class: `ad-badge ${order.status}`, text: STATUS[order.status] || order.status })
    ),
    h(
      "div",
      { class: "ad-order-body" },
      h(
        "div",
        {},
        h("h4", { text: "Itens" }),
        itemList,
        h("p", { text: `Frete: ${money(order.frete)}${order.frete_servico ? ` (${order.frete_servico})` : ""}${Number(order.desconto) > 0 ? ` · Desconto: ${money(order.desconto)}` : ""}${order.cupom ? ` (cupom ${order.cupom})` : ""}` }),
        h("h4", { text: "Cliente", style: "margin-top:14px" }),
        h("p", { text: `${order.cliente_nome} · ${order.cliente_email} · ${order.cliente_telefone}` }),
        chat ? h("a", { class: "ad-btn ad-btn-ghost ad-btn-small", href: chat, target: "_blank", rel: "noopener", text: "Conversar no WhatsApp" }) : null,
        h("h4", { text: "Entrega", style: "margin-top:14px" }),
        ...(order.entrega_tipo === "retirada"
          ? [
              h("p", { text: "RETIRADA NO LOCAL (o cliente vem buscar)" }),
              h("p", { text: `CEP ${address.cep || ""} · ${address.cidade || ""}` })
            ]
          : addressText.map(line => h("p", { text: line }))),
        order.observacao ? h("p", { text: `Obs.: ${order.observacao}` }) : null
      ),
      h(
        "div",
        { class: "ad-stack" },
        h("h4", { text: "Atualizar pedido" }),
        statusSelect,
        carrier,
        code,
        link,
        save,
        h("h4", { text: "Histórico", style: "margin-top:6px" }),
        historyList
      )
    )
  );
}

async function renderPedidos() {
  const page = $("#pedidos");

  page.innerHTML = "";
  page.append(heading("Pedidos", "Confirme pagamentos, informe o rastreio e acompanhe cada compra."));

  const filter = h(
    "select",
    { class: "ad-input" },
    h("option", { value: "", text: "Todos os status" }),
    ...Object.entries(STATUS).map(([value, label]) => h("option", { value, text: label }))
  );

  const refresh = h("button", { class: "ad-btn ad-btn-ghost", type: "button", text: "Atualizar" });
  const box = h("div", { class: "ad-stack" });

  page.append(h("div", { class: "ad-toolbar" }, filter, refresh), box);

  async function load() {
    box.innerHTML = "";

    let query = supabase
      .from("pedidos")
      .select("*")
      .order("criado_em", { ascending: false })
      .limit(200);

    if (filter.value) query = query.eq("status", filter.value);

    const { data, error } = await query;

    if (error) {
      box.append(sqlError());
      return;
    }

    if (!data.length) {
      box.append(h("div", { class: "ad-card ad-empty", text: "Nenhum pedido por aqui ainda." }));
      return;
    }

    data.forEach(order => box.append(orderCard(order, load)));
  }

  filter.addEventListener("change", load);
  refresh.addEventListener("click", load);

  load();
}

// ==========================================
// CLIENTES
// ==========================================
async function renderClientes() {
  const page = $("#clientes");

  page.innerHTML = "";
  page.append(heading("Clientes", "Quem já comprou na sua loja, com total gasto e contato."));

  const { data, error } = await supabase
    .from("pedidos")
    .select("cliente_nome,cliente_email,cliente_telefone,total,status,criado_em")
    .order("criado_em", { ascending: false });

  if (error) {
    page.append(sqlError());
    return;
  }

  const byEmail = new Map();

  data.forEach(order => {
    const key = order.cliente_email.toLowerCase();

    if (!byEmail.has(key)) {
      byEmail.set(key, {
        nome: order.cliente_nome,
        email: order.cliente_email,
        telefone: order.cliente_telefone,
        pedidos: 0,
        gasto: 0,
        ultimo: order.criado_em
      });
    }

    const client = byEmail.get(key);

    client.pedidos += 1;

    if (order.status !== "cancelado" && order.status !== "aguardando_pagamento") {
      client.gasto += Number(order.total);
    }
  });

  const clients = [...byEmail.values()];

  const search = h("input", { class: "ad-input", type: "search", placeholder: "Buscar por nome ou e-mail" });
  const tableBox = h("div", { class: "ad-card ad-table-wrap" });

  function draw() {
    const term = search.value.trim().toLowerCase();
    const filtered = clients.filter(c =>
      c.nome.toLowerCase().includes(term) || c.email.toLowerCase().includes(term)
    );

    tableBox.innerHTML = "";

    if (!filtered.length) {
      tableBox.append(h("p", { class: "ad-empty", text: "Nenhum cliente encontrado." }));
      return;
    }

    const table = h(
      "table",
      { class: "ad-table" },
      h("thead", {}, h("tr", {}, ...["Cliente", "Contato", "Pedidos", "Total pago", "Último pedido", ""].map(t => h("th", { text: t })))),
      h(
        "tbody",
        {},
        ...filtered.map(c => {
          const link = whatsappFor(c.telefone, `Olá, ${c.nome.split(" ")[0]}! Tudo bem? Aqui é da Mellya.`);

          return h(
            "tr",
            {},
            h("td", { text: c.nome }),
            h("td", { text: `${c.email} · ${c.telefone}` }),
            h("td", { text: String(c.pedidos) }),
            h("td", { text: money(c.gasto) }),
            h("td", { text: dateBR(c.ultimo) }),
            h("td", {}, link ? h("a", { class: "ad-btn ad-btn-ghost ad-btn-small", href: link, target: "_blank", rel: "noopener", text: "WhatsApp" }) : "")
          );
        })
      )
    );

    tableBox.append(table);
  }

  search.addEventListener("input", draw);

  page.append(h("div", { class: "ad-toolbar" }, search), tableBox);
  draw();
}

// ==========================================
// CUPONS
// ==========================================
const CAMPOS_CUPOM = [
  { path: "codigo", label: "Código (o cliente digita)", tipo: "text" },
  {
    path: "tipo",
    label: "Tipo de desconto",
    tipo: "select",
    opcoes: [
      { valor: "percentual", rotulo: "Porcentagem (%)" },
      { valor: "valor", rotulo: "Valor fixo (R$)" },
      { valor: "frete_gratis", rotulo: "Frete grátis" }
    ]
  },
  { path: "valor", label: "Valor do desconto (% ou R$)", tipo: "number", min: 0, step: 0.01, dica: "Ignorado no frete grátis." },
  { path: "minimo", label: "Compra mínima (R$)", tipo: "number", min: 0, step: 0.01, dica: "0 = sem mínimo." },
  { path: "desconto_maximo", label: "Desconto máximo em R$ (só para %)", tipo: "number", min: 0, step: 0.01, dica: "0 = sem limite." },
  { path: "inicio", label: "Começa em", tipo: "date", dica: "Vazio = já vale." },
  { path: "validade", label: "Vale até", tipo: "date", dica: "Vazio = não expira." },
  { path: "limite_total", label: "Limite de usos no total", tipo: "number", min: 0, dica: "0 = ilimitado." },
  { path: "limite_por_cliente", label: "Limite de usos por cliente", tipo: "number", min: 0, dica: "1 = cada cliente usa uma vez. 0 = ilimitado." },
  {
    path: "destino",
    label: "Quem pode usar",
    tipo: "select",
    wide: true,
    opcoes: [
      { valor: "todos", rotulo: "Qualquer pessoa que tenha o código" },
      { valor: "conta", rotulo: "Só clientes com conta na loja" },
      { valor: "primeira_compra", rotulo: "Só quem nunca comprou (primeira compra)" },
      { valor: "especificos", rotulo: "Só clientes específicos (e-mails abaixo)" },
      { valor: "avaliadores", rotulo: "Só quem avaliou uma peça (liberado quando a avaliação for aprovada)" }
    ]
  },
  { path: "emails", label: "E-mails liberados (um por linha) — só para 'clientes específicos'", tipo: "textarea", wide: true },
  { path: "ativo", label: "Cupom ativo", tipo: "checkbox" }
];

const CAMPOS_CUPOM_VISUAL = [
  { path: "titulo", label: "Título do cartão", tipo: "text", dica: "Ex.: 10% de desconto na sua primeira compra" },
  { path: "descricao", label: "Texto do cartão", tipo: "textarea", wide: true },
  { path: "texto_botao", label: "Texto do botão", tipo: "text" },
  { path: "cor_fundo", label: "Cor do cartão", tipo: "color" },
  { path: "cor_texto", label: "Cor das letras", tipo: "color" },
  { path: "cor_botao", label: "Cor do botão", tipo: "color" },
  { path: "flutuante", label: "Mostrar flutuando na loja para o cliente resgatar", tipo: "checkbox" },
  {
    path: "posicao",
    label: "Onde aparece na tela",
    tipo: "select",
    opcoes: [
      { valor: "inferior-esquerda", rotulo: "Embaixo, à esquerda" },
      { valor: "inferior-centro", rotulo: "Embaixo, no centro" },
      { valor: "inferior-direita", rotulo: "Embaixo, à direita" },
      { valor: "superior-esquerda", rotulo: "No alto, à esquerda" },
      { valor: "superior-centro", rotulo: "No alto, no centro" },
      { valor: "superior-direita", rotulo: "No alto, à direita" },
      { valor: "centro", rotulo: "No meio da tela (janela)" }
    ]
  },
  { path: "atraso_s", label: "Aparece depois de (segundos)", tipo: "number", min: 0, max: 120 }
];

const COUPON_DESTINOS = {
  todos: "Qualquer pessoa",
  conta: "Clientes com conta",
  primeira_compra: "Primeira compra",
  especificos: "Clientes específicos",
  avaliadores: "Quem avaliou uma peça"
};

function couponDefaults() {
  return {
    codigo: "", tipo: "percentual", valor: 10, minimo: 0, desconto_maximo: 0,
    inicio: "", validade: "", limite_total: 0, limite_por_cliente: 1,
    destino: "todos", emails: [], ativo: true,
    titulo: "", descricao: "", texto_botao: "Resgatar cupom",
    cor_fundo: "#350C0D", cor_texto: "#FFFFFF", cor_botao: "#C6A15B",
    flutuante: false, posicao: "inferior-esquerda", atraso_s: 3
  };
}

function couponSummary(c) {
  const what =
    c.tipo === "percentual" ? `${Number(c.valor)}% de desconto`
    : c.tipo === "valor" ? `${money(c.valor)} de desconto`
    : "Frete grátis";

  return [
    what,
    COUPON_DESTINOS[c.destino] || c.destino,
    Number(c.minimo) > 0 ? `mínimo ${money(c.minimo)}` : null,
    Number(c.limite_por_cliente) > 0 ? `${c.limite_por_cliente} uso(s) por cliente` : null,
    c.validade ? `até ${new Date(c.validade + "T12:00:00").toLocaleDateString("pt-BR")}` : "sem validade"
  ].filter(Boolean).join(" · ");
}

async function renderCupons() {
  const page = $("#cupons");

  page.innerHTML = "";
  page.append(heading("Cupons e ofertas", "Crie cupons, escolha quem pode usar, personalize o cartão e mostre flutuando na loja para o cliente resgatar."));

  const [couponsResult, usesResult] = await Promise.all([
    supabase.from("cupons").select("*").order("criado_em", { ascending: false }),
    supabase.from("cupom_usos").select("cupom_id")
  ]);

  if (couponsResult.error) {
    page.append(sqlError());
    return;
  }

  const usos = {};

  let storeSettings = null;

  try {
    storeSettings = await loadSettings();
  } catch {
    storeSettings = null;
  }

  (usesResult.data || []).forEach(u => { usos[u.cupom_id] = (usos[u.cupom_id] || 0) + 1; });

  const coupons = couponsResult.data || [];
  const formBox = h("div", {});
  const listBox = h("div", { class: "ad-card" });

  page.append(h("div", { class: "ad-stack" }, formBox, listBox));

  // ---------- formulário (novo ou edição) ----------
  function buildForm(existing) {
    formBox.innerHTML = "";

    const base = existing ? { ...couponDefaults(), ...existing } : couponDefaults();

    base.emails = Array.isArray(base.emails) ? base.emails.join("\n") : "";
    base.inicio = base.inicio || "";
    base.validade = base.validade || "";

    const getters = {};
    const grid1 = h("div", { class: "ad-grid" });
    const grid2 = h("div", { class: "ad-grid" });

    CAMPOS_CUPOM.forEach(campo => grid1.append(renderField(campo, base[campo.path], getters)));
    CAMPOS_CUPOM_VISUAL.forEach(campo => grid2.append(renderField(campo, base[campo.path], getters)));

    // prévia do cartão
    const preview = h("div", {
      style: "margin-top:14px;padding:18px 20px;border-radius:14px;max-width:340px;font-size:12px;line-height:1.6"
    });

    function updatePreview() {
      const value = (path) => (getters[path] ? getters[path]() : "");

      preview.style.background = value("cor_fundo") || "#350C0D";
      preview.style.color = value("cor_texto") || "#fff";
      preview.innerHTML = "";

      preview.append(
        h("strong", { style: "display:block;font-size:15px;margin-bottom:4px", text: value("titulo") || "Cupom para você" }),
        h("div", { style: "opacity:.9;margin-bottom:12px;white-space:pre-line", text: value("descricao") || "O texto do cupom aparece aqui." }),
        h("span", {
          style: `display:inline-block;padding:9px 16px;border-radius:6px;font-size:11px;font-weight:600;background:${value("cor_botao") || "#C6A15B"};color:${value("cor_fundo") || "#350C0D"}`,
          text: value("texto_botao") || "Resgatar cupom"
        })
      );
    }

    const card = h(
      "form",
      { class: "ad-card" },
      h("h3", { text: existing ? `Editar cupom ${existing.codigo}` : "Novo cupom" }),
      h("p", { class: "ad-help", text: "Regras do cupom" }),
      grid1,
      h("h3", { text: "Cartão do cupom (como o cliente vê)", style: "margin-top:20px" }),
      h("p", { class: "ad-help", text: "Personalize o texto e as cores. Se ligar 'flutuando', o cartão aparece na loja no lugar escolhido, com um botão para resgatar." }),
      grid2,
      h("p", { class: "ad-help", style: "margin-top:14px", text: "Prévia:" }),
      preview
    );

    card.addEventListener("input", updatePreview);
    card.addEventListener("change", updatePreview);

    const save = h("button", { class: "ad-btn ad-btn-primary", type: "submit", text: existing ? "Salvar alterações" : "+ Criar cupom" });
    const bar = h("div", { class: "ad-savebar" });

    if (existing) {
      const cancel = h("button", { class: "ad-btn ad-btn-ghost", type: "button", text: "Cancelar edição" });

      cancel.addEventListener("click", () => buildForm(null));
      bar.append(cancel);
    }

    bar.append(save);
    card.append(bar);

    card.addEventListener("submit", async (event) => {
      event.preventDefault();

      const get = (path) => getters[path]();
      const text = (path) => String(get(path) || "").trim();

      const payload = {
        codigo: text("codigo").toUpperCase(),
        tipo: get("tipo"),
        valor: Number(get("valor")) || 0,
        minimo: Number(get("minimo")) || 0,
        desconto_maximo: Number(get("desconto_maximo")) || 0,
        inicio: text("inicio") || null,
        validade: text("validade") || null,
        limite_total: Number(get("limite_total")) || 0,
        limite_por_cliente: Number(get("limite_por_cliente")) || 0,
        destino: get("destino"),
        emails: text("emails").split(/[\n,;]+/).map(e => e.trim().toLowerCase()).filter(Boolean),
        ativo: Boolean(get("ativo")),
        titulo: text("titulo") || null,
        descricao: text("descricao") || null,
        texto_botao: text("texto_botao") || "Resgatar cupom",
        cor_fundo: get("cor_fundo"),
        cor_texto: get("cor_texto"),
        cor_botao: get("cor_botao"),
        flutuante: Boolean(get("flutuante")),
        posicao: get("posicao"),
        atraso_s: Number(get("atraso_s")) || 0
      };

      if (!payload.codigo) {
        toast("Digite o código do cupom.", false);
        return;
      }

      if (payload.destino === "especificos" && payload.emails.length === 0) {
        toast("Escreva ao menos um e-mail para o cupom de clientes específicos.", false);
        return;
      }

      save.disabled = true;

      const result = existing
        ? await supabase.from("cupons").update(payload).eq("id", existing.id)
        : await supabase.from("cupons").insert(payload);

      save.disabled = false;

      if (result.error) {
        console.error(result.error);
        toast(result.error.code === "23505" ? "Esse código já existe." : "Não foi possível salvar. Rode o SQL mais recente no Supabase.", false);
        return;
      }

      toast(existing ? "Cupom atualizado!" : "Cupom criado!");
      renderCupons();
    });

    formBox.append(card);
    updatePreview();
  }

  // ---------- lista ----------
  function couponLink(code) {
    return `${storeBase(storeSettings)}?cupom=${encodeURIComponent(code)}`;
  }

  function drawList() {
    listBox.innerHTML = "";
    listBox.append(h("h3", { text: "Seus cupons" }));

    if (!coupons.length) listBox.append(h("p", { class: "ad-empty", text: "Nenhum cupom criado ainda." }));

    coupons.forEach(coupon => {
      const edit = h("button", { class: "ad-btn ad-btn-ghost ad-btn-small", type: "button", text: "Editar" });
      const toggle = h("button", { class: "ad-btn ad-btn-ghost ad-btn-small", type: "button", text: coupon.ativo ? "Desativar" : "Ativar" });
      const copy = h("button", { class: "ad-btn ad-btn-ghost ad-btn-small", type: "button", text: "Copiar link" });
      const send = h("button", { class: "ad-btn ad-btn-primary ad-btn-small", type: "button", text: "Mandar para um cliente" });
      const remove = h("button", { class: "ad-btn ad-btn-danger ad-btn-small", type: "button", text: "Excluir" });

      edit.addEventListener("click", () => {
        buildForm(coupon);
        formBox.scrollIntoView({ behavior: "smooth", block: "start" });
      });

      toggle.addEventListener("click", async () => {
        await supabase.from("cupons").update({ ativo: !coupon.ativo }).eq("id", coupon.id);
        renderCupons();
      });

      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(couponLink(coupon.codigo));
          toast("Link copiado! Quem abrir já recebe o cupom salvo.");
        } catch {
          prompt("Copie o link:", couponLink(coupon.codigo));
        }
      });

      remove.addEventListener("click", async () => {
        if (!confirm(`Excluir o cupom ${coupon.codigo}?`)) return;

        await supabase.from("cupons").delete().eq("id", coupon.id);
        renderCupons();
      });

      const sendBox = h("div", { class: "ad-oextra", hidden: true, style: "margin:10px 0 0" });

      send.addEventListener("click", async () => {
        sendBox.hidden = !sendBox.hidden;

        if (sendBox.hidden || sendBox.dataset.ready) return;

        sendBox.dataset.ready = "1";

        // clientes que já compraram
        const { data: orders } = await supabase
          .from("pedidos")
          .select("cliente_nome,cliente_email,cliente_telefone")
          .order("criado_em", { ascending: false });

        const people = new Map();

        (orders || []).forEach(o => {
          const key = String(o.cliente_email).toLowerCase();

          if (!people.has(key)) people.set(key, { nome: o.cliente_nome, email: key, telefone: o.cliente_telefone });
        });

        const select = h("select", { class: "ad-input" }, h("option", { value: "", text: "Escolha uma cliente que já comprou..." }));

        [...people.values()].forEach((p, index) => {
          select.append(h("option", { value: String(index), text: `${p.nome} — ${p.telefone}` }));
        });

        const list = [...people.values()];
        const phone = h("input", { class: "ad-input", type: "text", placeholder: "ou digite o WhatsApp (com DDD)" });
        const email = h("input", { class: "ad-input", type: "text", placeholder: "E-mail da cliente (se o cupom for de clientes específicos)" });
        const name = h("input", { class: "ad-input", type: "text", placeholder: "Nome (opcional)" });

        select.addEventListener("change", () => {
          const person = list[Number(select.value)];

          if (!person) return;

          phone.value = person.telefone;
          email.value = person.email;
          name.value = person.nome;
        });

        const go = h("button", { class: "ad-btn ad-btn-primary ad-btn-small", type: "button", text: "Abrir WhatsApp com o cupom" });

        go.addEventListener("click", async () => {
          const first = (name.value.trim().split(" ")[0]) || "";
          const text =
            `Olá${first ? ", " + first : ""}! Separei um cupom especial para você na Mellya: ` +
            `${coupon.titulo || coupon.codigo}. Para usar é só abrir este link: ${couponLink(coupon.codigo)}`;

          const link = whatsappFor(phone.value, text);

          if (!link) {
            toast("Escolha uma cliente ou digite o WhatsApp.", false);
            return;
          }

          // cupom de clientes específicos: libera o e-mail dela
          if (coupon.destino === "especificos" && email.value.trim()) {
            const emails = new Set([...(coupon.emails || []), email.value.trim().toLowerCase()]);

            coupon.emails = [...emails];
            await supabase.from("cupons").update({ emails: coupon.emails }).eq("id", coupon.id);
            toast("E-mail liberado para este cupom.");
          }

          window.open(link, "_blank", "noopener");
        });

        sendBox.append(select, name, phone, email, go);
      });

      listBox.append(
        h(
          "div",
          { class: "ad-oitem" },
          h(
            "div",
            { class: "ad-inline", style: "justify-content:space-between" },
            h("div", {},
              h("strong", { text: coupon.codigo }),
              h("small", { style: "display:block;color:#8B7C79;font-size:11px;margin-top:3px", text: couponSummary(coupon) }),
              h("small", { style: "display:block;color:#8B7C79;font-size:10px;margin-top:2px", text: `${usos[coupon.id] || 0} uso(s)${coupon.limite_total > 0 ? ` de ${coupon.limite_total}` : ""}${coupon.flutuante ? " · aparece flutuando na loja" : ""}` })
            ),
            h("span", { class: `ad-badge ${coupon.ativo ? "pago" : "cancelado"}`, text: coupon.ativo ? "Ativo" : "Inativo" })
          ),
          h("div", { class: "ad-row-actions", style: "margin-top:10px" }, edit, toggle, copy, send, remove),
          sendBox
        )
      );
    });
  }

  buildForm(null);
  drawList();
}

// ==========================================
// PERSONALIZAR LOJA E CONFIGURAÇÕES
// ==========================================
const FONTES_TITULO = ["Cormorant Garamond", "Playfair Display", "Bodoni Moda", "Italiana", "Marcellus", "Cinzel"];
const FONTES_TEXTO = ["Jost", "Montserrat", "Lato", "Nunito Sans", "Poppins"];

const DEFAULTS = {
  textos: {
    faixa: "Elegância em cada detalhe. Bem-vinda à Mellya.",
    hero_eyebrow: "ELEGANCE AND STYLE",
    hero_titulo: "A beleza está\nnos detalhes.",
    hero_descricao: "Descubra joias que traduzem delicadeza, elegância e personalidade.",
    hero_botao: "Conheça nossa coleção",
    vitrine_eyebrow: "SELEÇÃO ESPECIAL",
    vitrine_titulo: "Nossas joias",
    vitrine_descricao: "Peças feitas para encantar.",
    sobre_eyebrow: "UM TOQUE DE ELEGÂNCIA",
    sobre_titulo: "Mais que uma joia,\numa expressão de estilo.",
    sobre_texto: "Na Mellya, acreditamos que os pequenos detalhes fazem toda a diferença. Cada peça carrega beleza, delicadeza e personalidade.",
    rodape_nome: "Mellya",
    rodape_slogan: "Elegance and Style"
  },
  cores: {
    cabecalho: "#350C0C",
    cabecalho_texto: "#FFFFFF",
    icones: "#C6A15B",
    faixa: "#350C0C",
    faixa_texto: "#FFFFFF",
    destaque: "#C6A15B",
    titulos: "#350C0D",
    texto: "#443735",
    botao: "#350C0D",
    botao_texto: "#FFFFFF",
    fundo_pagina: "#FFFFFF",
    fundo_hero: "#F7F1EA",
    fundo_vitrine: "#F4EEE5",
    fundo_cards: "#FFFFFF",
    fundo_sobre: "#EBDCD6",
    rodape: "#350C0C",
    rodape_texto: "#FFFFFF",
    chat: "#350C0D"
  },
  fontes: { titulos: "Cormorant Garamond", textos: "Jost" },
  imagens: { logo: "", hero_fundo: "", hero_fundo_mobile: "", hero_esq: "", hero_dir: "" },
  layout: {
    logo_altura: 64, hero_altura: 460, sobre_altura: 60, colunas: 4, mostrar_faixa: true,
    mobile_menu: "linha", mobile_logo_altura: 46, mobile_hero_altura: 300, mobile_colunas: 2, mobile_esconder_faixa: false,
    mobile_texto: 100, mobile_botoes: 100, mobile_foto_cartao: "quadrada", mobile_foto_produto: "quadrada", mobile_espaco: 65,
    mobile_etiqueta: 85, mobile_espaco_topo: 24, vitrine_espaco_topo: 40
  },
  retirada: {
    ativa: false,
    titulo: "Retirar na loja",
    endereco: "",
    horario: "",
    instrucoes: "Combine o dia e o horário da retirada pelo WhatsApp.",
    cidades: "",
    ceps: ""
  },
  contato: { whatsapp: "", instagram: "", email: "" },
  chat: {
    ativo: true,
    posicao: "direita",
    titulo: "Fale com a Mellya",
    boas_vindas: "Olá! Como posso ajudar? Deixe sua mensagem que respondo assim que possível."
  },
  pagamento: {
    pix_chave: "",
    pix_nome: "MELLYA",
    pix_cidade: "SALVADOR",
    frete_fixo: 0,
    frete_gratis_acima: 0,
    aviso_pix: "Depois de pagar, avise pelo botão de mensagem para agilizarmos o envio do seu pedido.",
    mercadopago_ativo: false,
    pix_direto: true
  },
  avaliacoes: { ativo: true, aprovacao_automatica: false },
  loja: { url: "" },
  frete: {
    plano_b: false,
    modo: "fixo",
    cep_origem: "",
    peso_base_g: 50,
    peso_peca_g: 30,
    altura_cm: 2,
    largura_cm: 11,
    comprimento_cm: 16,
    servicos: "1,2,17"
  }
};

const GRUPOS_LOJA = [
  {
    titulo: "Textos da página inicial",
    ajuda: "Troque qualquer texto da loja. Deixe um campo vazio para escondê-lo.",
    campos: [
      { path: "textos.faixa", label: "Faixa do topo", tipo: "text", wide: true },
      { path: "textos.hero_eyebrow", label: "Nome em destaque (etiqueta sobre a linha do cabeçalho)", tipo: "text", wide: true },
      { path: "textos.vitrine_eyebrow", label: "Vitrine: etiqueta", tipo: "text" },
      { path: "textos.vitrine_titulo", label: "Vitrine: título", tipo: "text" },
      { path: "textos.vitrine_descricao", label: "Vitrine: descrição", tipo: "text", wide: true },
      { path: "textos.rodape_nome", label: "Rodapé: nome", tipo: "text" },
      { path: "textos.rodape_slogan", label: "Rodapé: frase", tipo: "text" }
    ]
  },
  {
    titulo: "Cores",
    ajuda: "Todas as cores da loja. O cabeçalho já está igual ao fundo da logo (#350C0C).",
    campos: [
      { path: "cores.cabecalho", label: "Cabeçalho (fundo)", tipo: "color" },
      { path: "cores.cabecalho_texto", label: "Cabeçalho: letras do menu", tipo: "color" },
      { path: "cores.icones", label: "Cabeçalho: ícones", tipo: "color" },
      { path: "cores.faixa", label: "Faixa do topo (fundo)", tipo: "color" },
      { path: "cores.faixa_texto", label: "Faixa do topo (letras)", tipo: "color" },
      { path: "cores.destaque", label: "Dourado (detalhes e linhas)", tipo: "color" },
      { path: "cores.titulos", label: "Títulos", tipo: "color" },
      { path: "cores.texto", label: "Texto comum", tipo: "color" },
      { path: "cores.botao", label: "Botões (fundo)", tipo: "color" },
      { path: "cores.botao_texto", label: "Botões (letras)", tipo: "color" },
      { path: "cores.fundo_pagina", label: "Fundo da página", tipo: "color" },
      { path: "cores.fundo_hero", label: "Fundo do banner", tipo: "color" },
      { path: "cores.fundo_vitrine", label: "Fundo da vitrine", tipo: "color" },
      { path: "cores.fundo_cards", label: "Fundo dos cartões das joias", tipo: "color" },
      { path: "cores.rodape", label: "Rodapé (fundo)", tipo: "color" },
      { path: "cores.rodape_texto", label: "Rodapé (letras)", tipo: "color" },
      { path: "cores.chat", label: "Botão e janela do chat", tipo: "color" }
    ]
  },
  {
    titulo: "Fontes",
    campos: [
      { path: "fontes.titulos", label: "Fonte dos títulos", tipo: "select", opcoes: FONTES_TITULO },
      { path: "fontes.textos", label: "Fonte dos textos", tipo: "select", opcoes: FONTES_TEXTO }
    ]
  },
  {
    titulo: "Banner da página inicial (foto ou vídeo)",
    ajuda: "A foto ou o vídeo escolhido ocupa TODO o espaço do banner, logo abaixo do cabeçalho. Fotos: JPG, PNG ou WEBP até 5 MB. Vídeos: MP4 ou WEBM até 50 MB (use vídeos curtos e leves). Para mudar a altura do banner, use 'Tamanhos e layout'.",
    campos: [
      { path: "imagens.logo", label: "Logo (deixe vazio para usar imagens/logo.png)", tipo: "image" },
      { path: "imagens.hero_fundo", label: "Banner: foto ou vídeo (ocupa toda a faixa do topo)", tipo: "image", video: true }
    ]
  },
  {
    titulo: "Tamanhos e layout",
    campos: [
      { path: "layout.logo_altura", label: "Altura da logo (px)", tipo: "number", min: 30, max: 140 },
      { path: "layout.hero_altura", label: "Altura do banner (px)", tipo: "number", min: 300, max: 900 },
      { path: "layout.colunas", label: "Joias por linha (computador)", tipo: "select", opcoes: ["2", "3", "4", "5"] },
      { path: "layout.vitrine_espaco_topo", label: "Espaço entre o banner/fotos e o título \"Nossas joias\" (px) — computador e tablet", tipo: "number", min: 0, max: 200, dica: "Menor = o título fica mais perto das fotos. 0 = colado." },
      { path: "layout.mostrar_faixa", label: "Mostrar a faixa do topo", tipo: "checkbox" }
    ]
  }
];

const GRUPOS_CONFIG = [
  {
    titulo: "Endereço da loja",
    ajuda: "O endereço público da sua loja. É usado na prévia do celular e nos links de cupom. Se a prévia mostrar o painel em vez da loja, preencha aqui.",
    campos: [
      { path: "loja.url", label: "Endereço da loja", tipo: "text", wide: true, dica: "Ex.: https://mellya-loja.joias.workers.dev — comece com https:// e não coloque a barra no final." }
    ]
  },
  {
    titulo: "Contato",
    ajuda: "O WhatsApp ativa os botões delicados de mensagem na sacola, no checkout e no acompanhamento do pedido.",
    campos: [
      { path: "contato.whatsapp", label: "WhatsApp (com DDD)", tipo: "text", dica: "Ex.: 71999999999" },
      { path: "contato.instagram", label: "Instagram (usuário ou link)", tipo: "text", dica: "Ex.: @mellya" },
      { path: "contato.email", label: "E-mail de contato", tipo: "text" }
    ]
  },
  {
    titulo: "Chat da loja",
    ajuda: "O botão redondo de chat aparece no canto da loja. As conversas chegam na aba Mensagens.",
    campos: [
      { path: "chat.ativo", label: "Mostrar o botão de chat", tipo: "checkbox" },
      { path: "chat.posicao", label: "Lado da tela", tipo: "select", opcoes: ["direita", "esquerda"] },
      { path: "chat.titulo", label: "Título da janela", tipo: "text" },
      { path: "chat.boas_vindas", label: "Mensagem de boas-vindas", tipo: "textarea", wide: true }
    ]
  },
  {
    titulo: "Mercado Pago (cartão de crédito e Pix automático)",
    ajuda: "Quando ligado, o cliente vê o botão 'Pagar com cartão de crédito ou Pix'. O pagamento é confirmado sozinho e o pedido muda para 'Pagamento confirmado'. Precisa das funções criar-pagamento e mp-webhook no Supabase (veja o passo a passo).",
    campos: [
      { path: "pagamento.mercadopago_ativo", label: "Ligar pagamento pelo Mercado Pago", tipo: "checkbox" },
      { path: "pagamento.pix_direto", label: "Mostrar também o Pix direto na sua chave (confirmação manual)", tipo: "checkbox" }
    ]
  },
  {
    titulo: "Pagamento por Pix",
    ajuda: "Na confirmação do pedido a cliente vê o QR Code e o Pix Copia e Cola já com o valor.",
    campos: [
      { path: "pagamento.pix_chave", label: "Sua chave Pix do Nubank", tipo: "text", dica: "Digite exatamente como está cadastrada. Celular: +5571999999999. CPF/CNPJ: só números. E-mail: em minúsculas." },
      { path: "pagamento.pix_nome", label: "Nome do recebedor (aparece no app do banco)", tipo: "text", dica: "Sem acentos, até 25 letras." },
      { path: "pagamento.pix_cidade", label: "Cidade", tipo: "text", dica: "Sem acentos, até 15 letras." },
      { path: "pagamento.aviso_pix", label: "Aviso depois do pedido", tipo: "textarea", wide: true }
    ]
  },
  {
    titulo: "Avaliações dos clientes",
    ajuda: "Os clientes (com conta) avaliam cada peça com estrelas, comentário, foto e vídeo. Por segurança, cada avaliação só aparece na loja depois que você aprova na aba Avaliações.",
    campos: [
      { path: "avaliacoes.ativo", label: "Mostrar avaliações nas páginas dos produtos", tipo: "checkbox" },
      { path: "avaliacoes.aprovacao_automatica", label: "Aprovar automaticamente (sem eu conferir antes)", tipo: "checkbox" }
    ]
  },
  {
    titulo: "Retirada no local (para clientes que moram perto)",
    ajuda: "Quando ligado, o cliente que mora perto escolhe entre receber em casa ou retirar com você, sem pagar frete. Se deixar cidades e CEPs vazios, todos os clientes veem a opção.",
    campos: [
      { path: "retirada.ativa", label: "Oferecer retirada no local", tipo: "checkbox" },
      { path: "retirada.titulo", label: "Nome da opção", tipo: "text", dica: "Ex.: Retirar na loja / Retirar com a Letícia" },
      { path: "retirada.endereco", label: "Endereço da retirada", tipo: "textarea", wide: true },
      { path: "retirada.horario", label: "Dias e horários", tipo: "text", dica: "Ex.: Seg a sex, das 14h às 18h" },
      { path: "retirada.instrucoes", label: "Instruções para o cliente", tipo: "textarea", wide: true },
      { path: "retirada.cidades", label: "Quem pode retirar: cidades (uma por linha)", tipo: "textarea", wide: true, dica: "Escreva como aparece no endereço, ex.: Salvador, Lauro de Freitas. Vazio = não restringe por cidade." },
      { path: "retirada.ceps", label: "Quem pode retirar: começo do CEP", tipo: "text", wide: true, dica: "Ex.: 40, 41 libera CEPs que começam com 40 e 41 (Salvador). Vazio = não restringe por CEP." }
    ]
  },
  {
    titulo: "Frete",
    ajuda: "Modo 'fixo': um valor único para todas. Modo 'superfrete': calcula pelo CEP da cliente com o SuperFrete (precisa da função calcular-frete e do token no Supabase).",
    campos: [
      { path: "frete.modo", label: "Como calcular o frete", tipo: "select", opcoes: ["fixo", "superfrete"] },
      { path: "frete.plano_b", label: "Plano B: se o SuperFrete falhar, cobrar o frete fixo abaixo (em vez de bloquear a compra)", tipo: "checkbox", wide: true },
      { path: "pagamento.frete_fixo", label: "Valor do frete fixo (R$)", tipo: "number", min: 0, step: 0.01, dica: "Só no modo fixo. 0 = frete grátis." },
      { path: "pagamento.frete_gratis_acima", label: "Frete grátis em compras acima de (R$)", tipo: "number", min: 0, step: 0.01, dica: "0 = desligado. Vale nos dois modos." }
    ]
  },
  {
    titulo: "SuperFrete: dados do envio",
    ajuda: "Usados só no modo 'superfrete'. A caixa e o peso são estimativas para joias pequenas; ajuste ao seu pacote real.",
    campos: [
      { path: "frete.cep_origem", label: "CEP de onde você envia", tipo: "text", dica: "Só números ou com hífen." },
      { path: "frete.servicos", label: "Serviços consultados", tipo: "text", dica: "1 = PAC, 2 = SEDEX, 17 = Mini Envios. Separe por vírgula." },
      { path: "frete.peso_base_g", label: "Peso da embalagem (g)", tipo: "number", min: 0 },
      { path: "frete.peso_peca_g", label: "Peso de cada joia (g)", tipo: "number", min: 0 },
      { path: "frete.altura_cm", label: "Altura da caixa (cm)", tipo: "number", min: 1 },
      { path: "frete.largura_cm", label: "Largura da caixa (cm)", tipo: "number", min: 1 },
      { path: "frete.comprimento_cm", label: "Comprimento da caixa (cm)", tipo: "number", min: 1 }
    ]
  }
];

function deepMerge(target, source) {
  if (!source || typeof source !== "object") return target;

  for (const key of Object.keys(source)) {
    const value = source[key];

    if (value && typeof value === "object" && !Array.isArray(value)) {
      if (!target[key] || typeof target[key] !== "object") target[key] = {};
      deepMerge(target[key], value);
    } else if (value !== undefined && value !== null) {
      target[key] = value;
    }
  }

  return target;
}

const getPath = (object, path) => path.split(".").reduce((acc, key) => acc?.[key], object);

function setPath(object, path, value) {
  const keys = path.split(".");
  const last = keys.pop();
  const target = keys.reduce((acc, key) => (acc[key] = acc[key] || {}), object);

  target[last] = value;
}

async function loadSettings() {
  const dados = structuredClone(DEFAULTS);

  const { data, error } = await supabase
    .from("configuracoes")
    .select("dados")
    .eq("id", 1)
    .maybeSingle();

  if (error) throw error;

  if (data?.dados) deepMerge(dados, data.dados);

  return dados;
}

// Cria um campo do formulário e registra como ler o valor dele
function renderField(campo, value, getters) {
  if (campo.tipo === "midias") return renderMidiasField(campo, value, getters);

  const wrap = h("label", { class: `ad-field${campo.wide ? " wide" : ""}` });
  const label = h("span", { text: campo.label });

  if (campo.tipo === "checkbox") {
    const input = h("input", { type: "checkbox", checked: Boolean(value) });

    getters[campo.path] = () => input.checked;

    return h("label", { class: "ad-check" }, input, campo.label);
  }

  wrap.append(label);

  if (campo.tipo === "text" || campo.tipo === "number" || campo.tipo === "date") {
    const input = h("input", {
      type: campo.tipo,
      value: value ?? "",
      min: campo.min,
      max: campo.max,
      step: campo.step
    });

    getters[campo.path] = () =>
      campo.tipo === "number" ? Number(input.value) || 0 : input.value.trim();

    wrap.append(input);
  } else if (campo.tipo === "textarea") {
    const input = h("textarea", { rows: "3" });

    input.value = value ?? "";
    getters[campo.path] = () => input.value;

    wrap.append(input);
  } else if (campo.tipo === "select") {
    const input = h(
      "select",
      {},
      ...campo.opcoes.map(option => {
        const optionValue = typeof option === "object" ? option.valor : option;
        const optionLabel = typeof option === "object" ? option.rotulo : option;

        return h("option", { value: optionValue, text: optionLabel, selected: String(optionValue) === String(value) });
      })
    );

    getters[campo.path] = () =>
      ["layout.colunas", "layout.mobile_colunas"].includes(campo.path) ? Number(input.value) : input.value;

    wrap.append(input);
  } else if (campo.tipo === "color") {
    const input = h("input", { type: "color", value: value || "#000000" });
    const code = h("code", { text: String(value || "").toUpperCase() });

    input.addEventListener("input", () => {
      code.textContent = input.value.toUpperCase();
    });

    getters[campo.path] = () => input.value.toUpperCase();

    wrap.append(h("div", { class: "ad-color" }, input, code));
  } else if (campo.tipo === "image") {
    const state = { url: value || "", file: null };
    const allowVideo = Boolean(campo.video);

    const accept = allowVideo
      ? "image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime,video/ogg,video/x-m4v,video/3gpp"
      : "image/jpeg,image/png,image/webp,image/gif,image/avif";

    const preview = h("img", { class: "ad-img-preview", alt: "" });
    const previewVideo = h("video", { class: "ad-img-preview", muted: true, playsinline: true });
    const fileInput = h("input", { type: "file", accept });
    const remove = h("button", { class: "ad-btn ad-btn-danger ad-btn-small", type: "button", text: "Remover" });

    let objectUrl = null;

    const refresh = () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }

      let src = state.url;
      let isVideo = /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(state.url || "");

      if (state.file) {
        objectUrl = URL.createObjectURL(state.file);
        src = objectUrl;
        isVideo = state.file.type.startsWith("video/");
      }

      preview.hidden = !src || isVideo;
      previewVideo.hidden = !src || !isVideo;
      remove.hidden = !src;

      if (src) (isVideo ? previewVideo : preview).src = src;
    };

    fileInput.addEventListener("change", () => {
      const file = fileInput.files[0];

      if (!file) return;

      const isVideoFile = file.type.startsWith("video/");
      const okImage = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"].includes(file.type);
      const okVideo = allowVideo && ["video/mp4", "video/webm", "video/quicktime", "video/ogg", "video/x-m4v", "video/3gpp"].includes(file.type);

      if (!okImage && !okVideo) {
        toast(allowVideo ? "Use foto (JPG, PNG, WEBP, GIF) ou vídeo (MP4, WEBM, MOV)." : "Use uma imagem JPG, PNG, WEBP ou GIF.", false);
        fileInput.value = "";
        return;
      }

      const limit = isVideoFile ? 50 * 1024 * 1024 : 5 * 1024 * 1024;

      if (file.size > limit) {
        toast(isVideoFile ? "O vídeo deve ter no máximo 50 MB." : "A imagem deve ter no máximo 5 MB.", false);
        fileInput.value = "";
        return;
      }

      state.file = file;
      refresh();
    });

    remove.addEventListener("click", () => {
      state.file = null;
      state.url = "";
      fileInput.value = "";
      refresh();
    });

    getters[campo.path] = async () => {
      if (!state.file) return state.url;

      const safeName = state.file.name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9._-]/g, "-");

      const filePath = `site/${Date.now()}-${safeName}`;

      const { error } = await supabase.storage
        .from("produtos")
        .upload(filePath, state.file, { upsert: false, contentType: state.file.type });

      if (error) throw error;

      return supabase.storage.from("produtos").getPublicUrl(filePath).data.publicUrl;
    };

    refresh();

    wrap.append(h("div", { class: "ad-img-box" }, preview, previewVideo, fileInput, remove));
  }

  if (campo.dica) wrap.append(h("small", { text: campo.dica }));

  return wrap;
}

async function renderEditor(pageId, title, description, grupos) {
  const page = $(`#${pageId}`);

  page.innerHTML = "";
  page.append(heading(title, description));

  let dados;

  try {
    dados = await loadSettings();
  } catch (error) {
    console.error(error);
    page.append(sqlError());
    return;
  }

  const getters = {};
  const stack = h("div", { class: "ad-stack" });

  grupos.forEach(grupo => {
    const grid = h("div", { class: "ad-grid" });

    grupo.campos.forEach(campo => grid.append(renderField(campo, getPath(dados, campo.path), getters)));

    stack.append(
      h(
        "section",
        { class: "ad-card" },
        h("h3", { text: grupo.titulo }),
        grupo.ajuda ? h("p", { class: "ad-help", text: grupo.ajuda }) : null,
        grid
      )
    );
  });

  const save = h("button", { class: "ad-btn ad-btn-primary", type: "button", text: "Salvar alterações" });
  const reset = h("button", { class: "ad-btn ad-btn-ghost", type: "button", text: "Restaurar padrão desta página" });
  const view = h("a", { class: "ad-btn ad-btn-ghost", href: "../index.html", target: "_blank", rel: "noopener", text: "Ver minha loja" });

  save.addEventListener("click", async () => {
    save.disabled = true;
    save.textContent = "Salvando...";

    try {
      const next = structuredClone(dados);

      for (const [path, getter] of Object.entries(getters)) {
        setPath(next, path, await getter());
      }

      const { error } = await supabase.from("configuracoes").upsert({ id: 1, dados: next });

      if (error) throw error;

      toast("Alterações salvas! Atualize a loja (Ctrl + F5) para ver.");
      renderEditor(pageId, title, description, grupos);
    } catch (error) {
      console.error("Erro ao salvar configurações:", error);
      toast("Não foi possível salvar. Confira o SQL do Supabase e o login.", false);
      save.disabled = false;
      save.textContent = "Salvar alterações";
    }
  });

  reset.addEventListener("click", async () => {
    if (!confirm("Voltar todos os campos desta página para o padrão?")) return;

    const next = structuredClone(dados);

    grupos.forEach(grupo => grupo.campos.forEach(campo => setPath(next, campo.path, getPath(DEFAULTS, campo.path))));

    const { error } = await supabase.from("configuracoes").upsert({ id: 1, dados: next });

    if (error) {
      toast("Não foi possível restaurar.", false);
      return;
    }

    toast("Padrão restaurado.");
    renderEditor(pageId, title, description, grupos);
  });

  page.append(stack, h("div", { class: "ad-savebar" }, view, reset, save));
}

// ==========================================
// CARREGAR CADA ÁREA AO ABRIR
// ==========================================
const LOADERS = {
  inicio: loadStats,
  categorias: renderCategorias,
  pedidos: renderPedidos,
  clientes: renderClientes,
  cupons: renderCupons,
  editor: () =>
    renderEditor(
      "editor",
      "Personalizar loja",
      "Mude textos, cores, fontes, imagens e tamanhos. Clique em Salvar para publicar na loja.",
      GRUPOS_LOJA
    ),
  configuracoes: () =>
    renderEditor(
      "configuracoes",
      "Configurações",
      "Contato, chave Pix e frete da sua loja.",
      GRUPOS_CONFIG
    )
};

function hook(button, page) {
  button.addEventListener("click", () => {
    if (LOADERS[page]) LOADERS[page]();
  });
}

document.querySelectorAll(".menu-item").forEach(button => hook(button, button.dataset.page));
document.querySelectorAll("[data-go]").forEach(button => hook(button, button.dataset.go));

supabase.auth.onAuthStateChange((event, session) => {
  if (session) setTimeout(loadStats, 0);
});


// ------------------------------------------
// CAMPO "VÁRIAS FOTOS E VÍDEOS" (galeria)
// ------------------------------------------
const midiasStyle = document.createElement("style");

midiasStyle.textContent = `
.ad-midias { display:grid; grid-template-columns:repeat(auto-fill, minmax(104px, 1fr)); gap:10px; margin-bottom:10px; }
.ad-midia { position:relative; border:1px solid #E5DCD4; border-radius:8px; overflow:hidden; background:#FAF8F5; }
.ad-midia img, .ad-midia video { width:100%; height:92px; object-fit:cover; display:block; }
.ad-midia .embed { height:92px; display:flex; align-items:center; justify-content:center; text-align:center; font-size:11px; padding:6px; color:#350C0D; }
.ad-midia-btns { display:flex; }
.ad-midia-btns button { flex:1; border:0; padding:7px 0; background:#F4EEE5; color:#350C0D; cursor:pointer; font-size:12px; }
.ad-midia-btns .del { background:#F8E8E8; color:#A52A2A; }
`;

document.head.appendChild(midiasStyle);

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime", "video/ogg", "video/x-m4v", "video/3gpp"];
const VIDEO_EXT = { mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime", m4v: "video/x-m4v", ogv: "video/ogg", ogg: "video/ogg", "3gp": "video/3gpp" };
const isEmbedLink = (url) => /^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|vimeo\.com)\//i.test(String(url || ""));
const isVideoLink = (url) => /\.(mp4|webm|mov|m4v|ogv|ogg|3gp)(\?.*)?$/i.test(String(url || ""));

function renderMidiasField(campo, value, getters) {
  const items = (Array.isArray(value) ? value : []).map(url => ({ url }));
  const MAX = 24;

  const wrap = h("div", { class: "ad-field wide" }, h("span", { text: campo.label }));
  const list = h("div", { class: "ad-midias" });

  const fileInput = h("input", {
    type: "file",
    multiple: true,
    accept: "image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime,video/ogg,video/x-m4v,video/3gpp"
  });

  const linkInput = h("input", { type: "text", placeholder: "ou cole o link de um vídeo do YouTube ou Vimeo" });
  const linkButton = h("button", { class: "ad-btn ad-btn-ghost ad-btn-small", type: "button", text: "Adicionar link" });

  function thumb(item) {
    if (item.file) {
      return item.type.startsWith("video/")
        ? h("video", { src: item.preview, muted: true, preload: "metadata", playsinline: true })
        : h("img", { src: item.preview, alt: "" });
    }

    if (isEmbedLink(item.url)) return h("div", { class: "embed", text: "▶ Vídeo (YouTube/Vimeo)" });
    if (isVideoLink(item.url)) return h("video", { src: item.url, muted: true, preload: "metadata", playsinline: true });

    return h("img", { src: item.url, alt: "" });
  }

  function draw() {
    list.innerHTML = "";

    items.forEach((item, index) => {
      const left = h("button", { type: "button", text: "◀", disabled: index === 0 });
      const right = h("button", { type: "button", text: "▶", disabled: index === items.length - 1 });
      const del = h("button", { type: "button", class: "del", text: "✕" });

      left.addEventListener("click", () => { [items[index - 1], items[index]] = [items[index], items[index - 1]]; draw(); });
      right.addEventListener("click", () => { [items[index + 1], items[index]] = [items[index], items[index + 1]]; draw(); });
      del.addEventListener("click", () => {
        if (item.preview) URL.revokeObjectURL(item.preview);
        items.splice(index, 1);
        draw();
      });

      list.append(h("div", { class: "ad-midia" }, thumb(item), h("div", { class: "ad-midia-btns" }, left, del, right)));
    });
  }

  fileInput.addEventListener("change", () => {
    for (const file of Array.from(fileInput.files)) {
      if (items.length >= MAX) {
        toast(`No máximo ${MAX} itens por galeria.`, false);
        break;
      }

      const ext = (file.name.split(".").pop() || "").toLowerCase();
      const type = file.type || VIDEO_EXT[ext] || "";
      const isVideoFile = VIDEO_TYPES.includes(type);

      if (!IMAGE_TYPES.includes(type) && !isVideoFile) {
        toast(`"${file.name}": use foto (JPG, PNG, WEBP, GIF) ou vídeo (MP4, WEBM, MOV).`, false);
        continue;
      }

      if (file.size > (isVideoFile ? 50 : 8) * 1024 * 1024) {
        toast(`"${file.name}" passa de ${isVideoFile ? 50 : 8} MB. Para vídeos grandes, use o link do YouTube.`, false);
        continue;
      }

      items.push({ file, type, preview: URL.createObjectURL(file), url: "" });
    }

    fileInput.value = "";
    draw();
  });

  linkButton.addEventListener("click", () => {
    const link = linkInput.value.trim();

    if (!isEmbedLink(link)) {
      toast("Cole um link do YouTube ou do Vimeo.", false);
      return;
    }

    items.push({ url: link });
    linkInput.value = "";
    draw();
  });

  getters[campo.path] = async () => {
    const urls = [];

    for (const item of items) {
      if (!item.file) {
        urls.push(item.url);
        continue;
      }

      const safeName = item.file.name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9._-]/g, "-");

      const filePath = `site/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safeName}`;

      const { error } = await supabase.storage
        .from("produtos")
        .upload(filePath, item.file, { upsert: false, contentType: item.type });

      if (error) throw error;

      urls.push(supabase.storage.from("produtos").getPublicUrl(filePath).data.publicUrl);
    }

    return urls;
  };

  draw();

  wrap.append(
    list,
    h("div", { class: "ad-inline" }, fileInput),
    h("div", { class: "ad-inline", style: "margin-top:8px" }, linkInput, linkButton),
    h("small", { text: "Fotos até 8 MB e vídeos até 50 MB (MP4, WEBM, MOV). Para vídeos maiores, use o link do YouTube ou do Vimeo. Use ◀ ▶ para mudar a ordem." })
  );

  return wrap;
}

// Endereço da loja: o que você escreveu em Configurações, ou o que dá para deduzir do painel
function storeBase(dados) {
  const configured = String(dados?.loja?.url || "").trim().replace(/\/+$/, "");

  if (/^https?:\/\//i.test(configured)) return configured + "/";

  const path = location.pathname;
  const index = path.indexOf("/admin");

  return location.origin + (index >= 0 ? path.slice(0, index) : "") + "/";
}

export {
  h, $, toast, heading, money, dateBR, whatsappFor, sqlError,
  loadSettings, setPath, getPath, deepMerge, renderField, DEFAULTS, storeBase
};
