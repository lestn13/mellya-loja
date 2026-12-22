import { supabase } from "./supabase.js";
import { settings, whatsappLink } from "./config.js";
import { h, money, $, isVideo } from "./util.js";

// ==========================================
// CONSTANTES
// ==========================================
export const STATUS = {
    aguardando_pagamento: "Aguardando pagamento",
    pago: "Pagamento confirmado",
    pronto_retirada: "Pronto para retirada",
    preparando: "Preparando seu pedido",
    enviado: "Enviado",
    entregue: "Entregue",
    cancelado: "Cancelado"
};

const STEPS = ["aguardando_pagamento", "pago", "preparando", "enviado", "entregue"];
const STEPS_RETIRADA = ["aguardando_pagamento", "pago", "preparando", "pronto_retirada", "entregue"];

const CART_KEY = "mellya_sacola";
const FAV_KEY = "mellya_favoritos";

const MESSAGE_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v11H9l-5 4v-15Z"/></svg>';

let cartPanel, checkoutPanel, favPanel, trackPanel;

const state = { cupom: null, frete: null, entrega: "envio", pagamento: null };

// ==========================================
// ARMAZENAMENTO NO NAVEGADOR
// ==========================================
function read(key) {
    try {
        return JSON.parse(localStorage.getItem(key)) || [];
    } catch {
        return [];
    }
}

function write(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // navegador bloqueou o armazenamento
    }
}

export const getCart = () => read(CART_KEY);

function saveCart(cart) {
    write(CART_KEY, cart);
    updateBadges();
    document.dispatchEvent(new CustomEvent("sacola:mudou"));

    if (cartPanel && !cartPanel.overlay.hidden) renderCart();
}

function getFavorites() {
    return read(FAV_KEY).map(String);
}

export function isFavorite(id) {
    return getFavorites().includes(String(id));
}

export function toggleFavorite(id) {
    const favorites = getFavorites();
    const key = String(id);
    const index = favorites.indexOf(key);

    if (index >= 0) favorites.splice(index, 1);
    else favorites.push(key);

    write(FAV_KEY, favorites);
    updateBadges();

    document.dispatchEvent(new CustomEvent("favoritos:mudou"));

    if (favPanel && !favPanel.overlay.hidden) renderFavorites();

    return index < 0;
}

function updateBadges() {
    const cartTotal = getCart().reduce((sum, item) => sum + item.quantidade, 0);
    const favTotal = getFavorites().length;

    const cartBadge = document.getElementById("cart-count");
    const favBadge = document.getElementById("fav-count");

    if (cartBadge) {
        cartBadge.textContent = cartTotal;
        cartBadge.hidden = cartTotal === 0;
    }

    if (favBadge) {
        favBadge.textContent = favTotal;
        favBadge.hidden = favTotal === 0;
    }
}

// ==========================================
// PAINÉIS (janelas laterais e centrais)
// ==========================================
export function createPanel(title, kind) {
    const titleEl = h("h2", { text: title });

    const closeButton = h("button", {
        class: "panel-close",
        type: "button",
        "aria-label": "Fechar",
        text: "×"
    });

    const body = h("div", { class: "panel-body" });

    const box = h(
        "div",
        { class: "panel-box", role: "dialog", "aria-modal": "true" },
        h("div", { class: "panel-head" }, titleEl, closeButton),
        body
    );

    const overlay = h("div", { class: `panel-overlay ${kind}`, hidden: true }, box);

    closeButton.addEventListener("click", () => closePanel(overlay));

    overlay.addEventListener("click", (event) => {
        if (event.target === overlay) closePanel(overlay);
    });

    document.body.appendChild(overlay);

    return { overlay, body, title: titleEl };
}

export function openPanel(panel) {
    panel.overlay.hidden = false;
    document.body.style.overflow = "hidden";
}

export function closePanel(overlay) {
    overlay.hidden = true;

    const anyOpen = [...document.querySelectorAll(".panel-overlay, .pm-overlay")]
        .some(node => !node.hidden);

    if (!anyOpen) document.body.style.overflow = "";
}

// ==========================================
// BOTÃO DELICADO DE MENSAGEM (WhatsApp)
// ==========================================
export function messageButton(text, label = "Falar com a Mellya") {
    const link = whatsappLink(text);

    if (!link) return null;

    const a = h("a", {
        class: "btn-message",
        href: link,
        target: "_blank",
        rel: "noopener"
    });

    a.innerHTML = MESSAGE_ICON;
    a.append(label);

    return a;
}

// ==========================================
// FRETE
// ==========================================
function calcFrete(subtotal, desconto = 0) {
    const fixo = Number(settings.pagamento.frete_fixo) || 0;
    const gratis = Number(settings.pagamento.frete_gratis_acima) || 0;

    if (gratis > 0 && subtotal - desconto >= gratis) return 0;

    return fixo;
}

function cartSubtotal(cart) {
    return cart.reduce((sum, item) => sum + item.preco * item.quantidade, 0);
}

// ==========================================
// SACOLA
// ==========================================
// Texto da variação: " (Dourado, 16)"
function variantText(item) {
    const parts = [item.cor, item.tamanho].filter(Boolean);

    return parts.length ? ` (${parts.join(", ")})` : "";
}

export function addToCart(item) {
    const cart = getCart();

    const existing = cart.find(line =>
        line.id === item.id &&
        (line.tamanho || null) === (item.tamanho || null) &&
        (line.cor || null) === (item.cor || null)
    );

    const have = existing ? existing.quantidade : 0;

    if (have + item.quantidade > item.estoque) {
        return {
            ok: false,
            message: `Você já tem ${have} na sacola e temos ${item.estoque} em estoque.`
        };
    }

    if (existing) {
        existing.quantidade += item.quantidade;
        existing.estoque = item.estoque;
        existing.preco = item.preco;
    } else {
        cart.push({ ...item });
    }

    saveCart(cart);

    return { ok: true };
}

function changeQuantity(index, delta) {
    const cart = getCart();
    const item = cart[index];

    if (!item) return;

    const next = item.quantidade + delta;

    if (next < 1) return;
    if (item.estoque && next > item.estoque) return;

    item.quantidade = next;
    saveCart(cart);
}

function removeItem(index) {
    const cart = getCart();
    cart.splice(index, 1);
    saveCart(cart);
}

function sumLine(label, value, className = "") {
    return h(
        "div",
        { class: `sum-line ${className}` },
        h("span", { text: label }),
        h("span", { text: value })
    );
}

function renderCart() {
    const body = cartPanel.body;
    body.innerHTML = "";

    const cart = getCart();

    if (cart.length === 0) {
        body.append(
            h(
                "div",
                { class: "panel-empty" },
                h("span", { text: "♡" }),
                h("p", { text: "Sua sacola está vazia." }),
                h("button", {
                    class: "btn-primary",
                    type: "button",
                    text: "Continuar comprando",
                    onclick: () => closePanel(cartPanel.overlay)
                })
            )
        );
        return;
    }

    const list = h("div", { class: "cart-list" });

    cart.forEach((item, index) => {
        const media = item.imagem
            ? h("img", { src: item.imagem, alt: item.nome, loading: "lazy" })
            : h("div", { class: "cart-noimg", text: "♡" });

        const atLimit = item.estoque && item.quantidade >= item.estoque;

        const qty = h(
            "div",
            { class: "cart-qty" },
            h("button", {
                type: "button",
                "aria-label": "Diminuir",
                text: "−",
                onclick: () => changeQuantity(index, -1)
            }),
            h("span", { text: String(item.quantidade) }),
            h("button", {
                type: "button",
                "aria-label": "Aumentar",
                text: "+",
                disabled: Boolean(atLimit),
                onclick: () => changeQuantity(index, 1)
            })
        );

        list.append(
            h(
                "div",
                { class: "cart-item" },
                media,
                h(
                    "div",
                    { class: "cart-info" },
                    h("strong", { text: item.nome }),
                    item.cor ? h("small", { text: `Cor: ${item.cor}` }) : null,
                    item.tamanho ? h("small", { text: `Tamanho: ${item.tamanho}` }) : null,
                    h("span", { text: money(item.preco * item.quantidade) }),
                    qty
                ),
                h("button", {
                    class: "cart-remove",
                    type: "button",
                    "aria-label": "Remover",
                    title: "Remover",
                    text: "×",
                    onclick: () => removeItem(index)
                })
            )
        );
    });

    const subtotal = cartSubtotal(cart);
    const quoted = settings.frete?.modo === "superfrete";
    const frete = quoted ? 0 : calcFrete(subtotal);
    const gratis = Number(settings.pagamento.frete_gratis_acima) || 0;
    const fixo = Number(settings.pagamento.frete_fixo) || 0;

    const summary = h(
        "div",
        { class: "cart-summary" },
        sumLine("Subtotal", money(subtotal)),
        sumLine("Frete", quoted ? "Calculado no pagamento" : frete === 0 ? "Grátis" : money(frete)),
        sumLine(quoted ? "Total dos produtos" : "Total", money(subtotal + frete), "sum-total")
    );

    body.append(list, summary);

    if (gratis > 0 && (quoted || fixo > 0) && subtotal < gratis) {
        body.append(
            h("p", {
                class: "cart-hint",
                text: `Faltam ${money(gratis - subtotal)} para ganhar frete grátis.`
            })
        );
    }

    body.append(
        h("button", {
            class: "btn-primary btn-block",
            type: "button",
            text: "Finalizar compra",
            onclick: () => {
                closePanel(cartPanel.overlay);
                openCheckout();
            }
        })
    );

    const resume = cart
        .map(i => `- ${i.quantidade}x ${i.nome}${variantText(i)}`)
        .join("\n");

    const message = messageButton(
        `Olá! Estou com uma dúvida sobre a minha sacola:\n${resume}\nTotal: ${money(subtotal + frete)}`
    );

    if (message) body.append(h("div", { class: "panel-message" }, message));
}

export function openCart() {
    renderCart();
    openPanel(cartPanel);
}

// ==========================================
// FAVORITOS
// ==========================================
async function renderFavorites() {
    const body = favPanel.body;
    body.innerHTML = "";

    const ids = getFavorites();
    let favorites = [];

    if (ids.length > 0) {
        const { data } = await supabase
            .from("produtos")
            .select("*")
            .in("id", ids)
            .eq("ativo", true);

        favorites = data || [];
    }

    if (favorites.length === 0) {
        body.append(
            h(
                "div",
                { class: "panel-empty" },
                h("span", { text: "♡" }),
                h("p", { text: "Você ainda não tem favoritos. Toque no coração das joias que você amar." }),
                h("button", {
                    class: "btn-primary",
                    type: "button",
                    text: "Continuar vendo as joias",
                    onclick: () => closePanel(favPanel.overlay)
                })
            )
        );
        return;
    }

    favorites.forEach(product => {
        const list = Array.isArray(product.imagens) && product.imagens.length
            ? product.imagens
            : product.imagem_url ? [product.imagem_url] : [];

        const cover = list.find(url => !isVideo(url));

        body.append(
            h(
                "div",
                { class: "cart-item" },
                cover
                    ? h("img", { src: cover, alt: product.nome, loading: "lazy" })
                    : h("div", { class: "cart-noimg", text: "♡" }),
                h(
                    "div",
                    { class: "cart-info" },
                    h("strong", { text: product.nome }),
                    h("span", { text: money(product.preco) }),
                    h("a", {
                        class: "btn-outline btn-small",
                        href: `produto.html?id=${encodeURIComponent(product.id)}`,
                        text: "Ver produto"
                    })
                ),
                h("button", {
                    class: "cart-remove",
                    type: "button",
                    "aria-label": "Remover dos favoritos",
                    title: "Remover",
                    text: "×",
                    onclick: () => toggleFavorite(product.id)
                })
            )
        );
    });
}

export function openFavorites() {
    renderFavorites();
    openPanel(favPanel);
}

// ==========================================
// PIX COPIA E COLA (BR Code)
// ==========================================
function emv(id, value) {
    return id + String(value.length).padStart(2, "0") + value;
}

function crc16(text) {
    let crc = 0xFFFF;

    for (let i = 0; i < text.length; i++) {
        crc ^= text.charCodeAt(i) << 8;

        for (let j = 0; j < 8; j++) {
            crc = (crc & 0x8000) ? (crc << 1) ^ 0x1021 : crc << 1;
            crc &= 0xFFFF;
        }
    }

    return crc.toString(16).toUpperCase().padStart(4, "0");
}

function cleanText(text, max) {
    return (
        String(text || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^A-Za-z0-9 ]/g, "")
            .toUpperCase()
            .slice(0, max)
            .trim() || "MELLYA"
    );
}

// Arruma a chave Pix para o formato que os bancos exigem
function normalizePixKey(raw) {
    const value = String(raw || "").trim();

    // e-mail
    if (value.includes("@")) return value.toLowerCase();

    // chave aleatória
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) return value.toLowerCase();

    // já começa com + (celular)
    if (value.startsWith("+")) return "+" + value.replace(/\D/g, "");

    // celular escrito como (71) 99999-9999
    if (/^\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}$/.test(value) && /[()\s]/.test(value)) {
        return "+55" + value.replace(/\D/g, "");
    }

    // CPF, CNPJ ou outro: só números
    return value.replace(/\D/g, "") || value;
}

function pixPayload({ chave, nome, cidade, valor }) {
    const account = emv("00", "br.gov.bcb.pix") + emv("01", normalizePixKey(chave));

    const payload =
        emv("00", "01") +
        emv("01", "11") +
        emv("26", account) +
        emv("52", "0000") +
        emv("53", "986") +
        emv("54", Number(valor).toFixed(2)) +
        emv("58", "BR") +
        emv("59", cleanText(nome, 25)) +
        emv("60", cleanText(cidade, 15)) +
        emv("62", emv("05", "***"));

    return payload + "6304" + crc16(payload + "6304");
}

async function makeQr(text) {
    try {
        const module = await import("https://esm.sh/qrcode@1.5.4");
        const QRCode = module.default || module;

        return await QRCode.toDataURL(text, {
            margin: 1,
            width: 260,
            color: { dark: "#350C0D", light: "#FFFFFF" }
        });
    } catch (error) {
        console.warn("Não foi possível gerar o QR Code:", error);
        return null;
    }
}

async function copyText(text, button) {
    try {
        await navigator.clipboard.writeText(text);
    } catch {
        const area = h("textarea", { style: "position:fixed;opacity:0" });
        area.value = text;
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        area.remove();
    }

    const original = button.textContent;
    button.textContent = "Copiado ✓";

    setTimeout(() => {
        button.textContent = original;
    }, 1800);
}

// ==========================================
// CHECKOUT
// ==========================================
// Valor do frete agora (null = cliente ainda não escolheu)
function currentFrete(subtotal, desconto) {
    // retirada no local: sem frete
    if (state.entrega === "retirada") return 0;

    // cupom de frete grátis
    if (state.cupom && state.cupom.freteGratis) return 0;

    const gratis = Number(settings.pagamento.frete_gratis_acima) || 0;

    if (settings.frete?.modo === "superfrete") {
        if (gratis > 0 && subtotal - desconto >= gratis) return 0;

        return state.frete ? state.frete.valor : null;
    }

    return calcFrete(subtotal, desconto);
}

function renderSummary() {
    const box = $("#co-resumo");

    if (!box) return;

    box.innerHTML = "";

    const cart = getCart();

    cart.forEach(item => {
        box.append(
            sumLine(
                `${item.quantidade}× ${item.nome}${variantText(item)}`,
                money(item.preco * item.quantidade)
            )
        );
    });

    const subtotal = cartSubtotal(cart);
    const desconto = state.cupom ? state.cupom.desconto : 0;
    const frete = currentFrete(subtotal, desconto);
    const total = Math.max(subtotal - desconto, 0) + (frete || 0);

    box.append(sumLine("Subtotal", money(subtotal), "sum-first"));

    if (desconto > 0) box.append(sumLine("Desconto", `- ${money(desconto)}`));

    box.append(
        sumLine(
            state.entrega === "retirada" ? "Retirada no local" : "Frete",
            frete === null ? "Informe o CEP" : frete === 0 ? "Grátis" : money(frete)
        ),
        sumLine("Total", money(total), "sum-total")
    );
}

let quoteRun = 0;

const QUOTE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Consulta o frete (SuperFrete) para o CEP digitado
async function quoteShipping(cep) {
    const box = $("#co-frete");

    if (!box) return;

    if (state.entrega === "retirada") {
        box.hidden = true;
        return;
    }

    if (settings.frete?.modo !== "superfrete") {
        box.hidden = true;
        return;
    }

    const run = ++quoteRun;

    state.frete = null;
    renderSummary();

    box.hidden = false;
    box.innerHTML = "";
    box.append(h("p", { class: "frete-msg", text: "Calculando o frete..." }));

    const quantity = getCart().reduce((sum, item) => sum + item.quantidade, 0);

    const { data, error } = await supabase.functions.invoke("calcular-frete", {
        body: { cep, quantidade: quantity }
    });

    if (run !== quoteRun) return;

    box.innerHTML = "";

    if (
        error ||
        !data ||
        !Array.isArray(data.opcoes) ||
        data.opcoes.length === 0 ||
        !data.opcoes.every(option => QUOTE_ID.test(String(option.id)))
    ) {
        if (data && Array.isArray(data.opcoes) && data.opcoes.length > 0) {
            console.warn("A função calcular-frete devolveu códigos de opção inválidos. Atualize o código dela.", data.opcoes);
        }

        // Plano B: se você ativou no painel, cobra o frete fixo em vez de travar a compra
        const fixed = Number(settings.pagamento.frete_fixo) || 0;

        if (settings.frete?.plano_b && fixed > 0) {
            state.frete = { cotacao: null, valor: fixed, servico: "Frete padrão" };

            box.append(
                h("p", {
                    class: "frete-msg",
                    text: `Não conseguimos consultar o frete agora. Vamos usar o frete padrão de ${money(fixed)}.`
                })
            );

            renderSummary();
            return;
        }

        let text = "Não foi possível calcular o frete agora.";

        try {
            const body = await error.context.json();

            if (body && body.error) text = body.error;
        } catch {
            // mantém a mensagem padrão
        }

        box.append(h("p", { class: "co-error", text }));

        const help = messageButton(
            `Olá! Não consegui calcular o frete para o CEP ${cep}. Pode me ajudar?`,
            "Pedir ajuda com o frete"
        );

        if (help) box.append(h("div", { class: "panel-message" }, help));
        return;
    }

    box.append(h("h4", { class: "frete-title", text: "Escolha o frete" }));

    const options = [...data.opcoes].sort((a, b) => Number(a.valor) - Number(b.valor));

    options.forEach((option, index) => {
        const input = h("input", {
            type: "radio",
            name: "co-frete-opcao",
            value: option.id,
            checked: index === 0
        });

        const choose = () => {
            state.frete = {
                cotacao: option.id,
                valor: Number(option.valor),
                servico: option.servico
            };
            renderSummary();
        };

        input.addEventListener("change", choose);

        if (index === 0) choose();

        box.append(
            h(
                "label",
                { class: "frete-option" },
                input,
                h(
                    "span",
                    { class: "frete-name" },
                    option.servico,
                    option.prazo ? h("small", { text: option.prazo }) : null
                ),
                h("strong", { text: money(option.valor) })
            )
        );
    });
}

// Mensagem no lugar das opções de frete, antes de a cliente digitar o CEP
function showFreightHint() {
    const box = $("#co-frete");

    if (!box) return;

    if (settings.frete?.modo !== "superfrete" || state.entrega === "retirada") {
        box.hidden = true;
        return;
    }

    box.hidden = false;
    box.innerHTML = "";
    box.append(h("p", { class: "frete-msg", text: "Digite o CEP acima para ver as opções de frete." }));
}

// ----- Retirada no local -----
function pickupInfoBox() {
    const cfg = settings.retirada || {};

    const box = h("div", { class: "co-retirada" }, h("strong", { text: cfg.titulo || "Retirada no local" }));

    if (cfg.endereco) box.append(h("p", { text: `📍 ${cfg.endereco}` }));
    if (cfg.horario) box.append(h("p", { text: `🕒 ${cfg.horario}` }));
    if (cfg.instrucoes) box.append(h("p", { text: cfg.instrucoes }));

    return box;
}

// A cliente mora perto? (regras de cidade e CEP definidas no painel)
function pickupEligible() {
    const cfg = settings.retirada || {};

    if (!cfg.ativa) return false;

    const cities = String(cfg.cidades || "")
        .toLowerCase()
        .split(/[\r\n,;]+/)
        .map(t => t.trim())
        .filter(Boolean);

    const prefixes = String(cfg.ceps || "")
        .split(/[\s,;]+/)
        .map(t => t.replace(/\D/g, ""))
        .filter(Boolean);

    if (cities.length === 0 && prefixes.length === 0) return true;

    const cep = ($("#co-cep")?.value || "").replace(/\D/g, "");
    const city = ($("#co-cidade")?.value || "").trim().toLowerCase();

    if (city && cities.includes(city)) return true;

    return prefixes.some(prefix => cep.startsWith(prefix));
}

// Ajusta a tela conforme a escolha: envio ou retirada
function applyDeliveryMode() {
    const pickup = state.entrega === "retirada";

    document.querySelectorAll("#co-form .co-addr-extra").forEach(node => {
        node.hidden = pickup;
    });

    const addrTitle = $("#co-addr-title");

    if (addrTitle) addrTitle.textContent = pickup ? "Seu CEP e cidade (para conferir a retirada)" : "Endereço de entrega";

    ["#co-rua", "#co-numero", "#co-bairro", "#co-uf"].forEach(id => {
        const field = $(id);

        if (field) field.required = !pickup;
    });

    const info = $("#co-retirada-info");

    if (info) {
        info.innerHTML = "";
        info.hidden = !pickup;

        if (pickup) info.append(pickupInfoBox());
    }

    if (pickup) {
        quoteRun++;
        state.frete = null;

        const shipping = $("#co-frete");

        if (shipping) shipping.hidden = true;
    } else {
        const digits = ($("#co-cep")?.value || "").replace(/\D/g, "");

        if (digits.length === 8) quoteShipping(digits);
        else showFreightHint();
    }

    renderSummary();
}

// A pergunta "Como você quer receber?" fica no TOPO do pedido: Correio ou retirada na loja
function updateDelivery() {
    const box = $("#co-entrega");

    if (!box) return;

    const cfg = settings.retirada || {};

    if (!cfg.ativa) {
        if (state.entrega === "retirada") {
            state.entrega = "envio";
            applyDeliveryMode();
        }

        box.hidden = true;
        return;
    }

    const hasRules = Boolean(String(cfg.cidades || "").trim() || String(cfg.ceps || "").trim());
    const cepReady = ($("#co-cep")?.value || "").replace(/\D/g, "").length === 8;
    const blocked = hasRules && cepReady && !pickupEligible();

    if (box.dataset.built !== "1") {
        box.dataset.built = "1";
        box.innerHTML = "";
        box.append(h("h4", { class: "frete-title", text: "Como você quer receber?" }));

        const mailInput = h("input", {
            type: "radio",
            name: "co-entrega",
            value: "envio",
            checked: state.entrega === "envio"
        });

        const pickInput = h("input", {
            type: "radio",
            name: "co-entrega",
            value: "retirada",
            checked: state.entrega === "retirada"
        });

        const pickSub = h("small", {});

        mailInput.addEventListener("change", () => {
            state.entrega = "envio";
            applyDeliveryMode();
        });

        pickInput.addEventListener("change", () => {
            state.entrega = "retirada";
            applyDeliveryMode();
        });

        box.append(
            h(
                "label",
                { class: "frete-option" },
                mailInput,
                h("span", { class: "frete-name" }, "Receber em casa pelo Correio", h("small", { text: "O frete é calculado pelo seu CEP" })),
                h("strong", { text: "" })
            ),
            h(
                "label",
                { class: "frete-option" },
                pickInput,
                h("span", { class: "frete-name" }, cfg.titulo || "Retirar na loja", pickSub),
                h("strong", { text: "Grátis" })
            )
        );

        box._pickInput = pickInput;
        box._pickSub = pickSub;
    }

    box.hidden = false;

    box._pickInput.disabled = blocked;
    box._pickSub.textContent = blocked
        ? "Não disponível para o seu CEP ou cidade"
        : hasRules
            ? `${cfg.endereco ? cfg.endereco + " · " : ""}Disponível só para quem mora perto`
            : (cfg.endereco || "Você vem buscar o pedido");

    if (blocked && state.entrega === "retirada") {
        state.entrega = "envio";
        box.querySelector("input[value=envio]").checked = true;
        applyDeliveryMode();
    }
}

// ----- Formas de pagamento disponíveis (escolhidas no painel) -----
function paymentOptions() {
    const pay = settings.pagamento || {};
    const options = [];

    if (pay.mercadopago_ativo) {
        options.push({
            value: "mercadopago",
            title: "Cartão de crédito ou Pix (Mercado Pago)",
            sub: "Parcele no cartão. O pagamento é confirmado automaticamente."
        });
    }

    if (String(pay.pix_chave || "").trim() && pay.pix_direto !== false) {
        options.push({
            value: "pix",
            title: "Pix direto",
            sub: "QR Code e Pix Copia e Cola com o valor do pedido."
        });
    }

    return options;
}

function renderPaymentChoice() {
    const box = $("#co-pay");

    if (!box) return;

    const options = paymentOptions();

    box.innerHTML = "";
    box.append(h("strong", { text: "Forma de pagamento" }));

    if (options.length === 0) {
        state.pagamento = null;
        box.append(h("span", { text: "Depois de confirmar o pedido, enviamos os dados do pagamento." }));
        return;
    }

    if (!options.some(option => option.value === state.pagamento)) {
        state.pagamento = options[0].value;
    }

    options.forEach(option => {
        const input = h("input", {
            type: "radio",
            name: "co-pagamento",
            value: option.value,
            checked: state.pagamento === option.value
        });

        input.addEventListener("change", () => {
            state.pagamento = option.value;
        });

        box.append(
            h(
                "label",
                { class: "frete-option" },
                input,
                h("span", { class: "frete-name" }, option.title, h("small", { text: option.sub })),
                h("span")
            )
        );
    });
}

function buildCheckout() {
    state.cupom = null;
    state.frete = null;
    state.entrega = "envio";
    state.pagamento = null;
    quoteRun++;

    checkoutPanel.title.textContent = "Finalizar pedido";

    const body = checkoutPanel.body;

    body.innerHTML = `
        <form id="co-form" class="co-form" autocomplete="on">
            <div id="co-entrega" class="co-frete" hidden></div>
            <div id="co-retirada-info" hidden></div>

            <h3>Seus dados</h3>
            <label class="fld">Nome completo
                <input id="co-nome" required autocomplete="name">
            </label>
            <div class="fld-row">
                <label class="fld">E-mail
                    <input id="co-email" type="email" required autocomplete="email">
                </label>
                <label class="fld">WhatsApp / telefone
                    <input id="co-tel" type="tel" required autocomplete="tel">
                </label>
            </div>

            <h3 id="co-addr-title">Endereço de entrega</h3>
            <div class="fld-row">
                <label class="fld">CEP
                    <input id="co-cep" inputmode="numeric" maxlength="9" required autocomplete="postal-code">
                </label>
                <label class="fld co-addr-extra">Número
                    <input id="co-numero" required>
                </label>
            </div>
            <label class="fld co-addr-extra">Rua
                <input id="co-rua" required autocomplete="address-line1">
            </label>
            <div class="fld-row">
                <label class="fld co-addr-extra">Complemento
                    <input id="co-comp">
                </label>
                <label class="fld co-addr-extra">Bairro
                    <input id="co-bairro" required>
                </label>
            </div>
            <div class="fld-row fld-row-city">
                <label class="fld">Cidade
                    <input id="co-cidade" required>
                </label>
                <label class="fld">UF
                    <input id="co-uf" maxlength="2" required>
                </label>
            </div>

            <div id="co-frete" class="co-frete" hidden></div>

            <label class="fld">Observações (opcional)
                <textarea id="co-obs" rows="2"></textarea>
            </label>

            <h3>Cupom de desconto</h3>
            <div class="co-coupon">
                <input id="co-cupom" placeholder="Digite o código">
                <button type="button" id="co-cupom-btn" class="btn-outline">Aplicar</button>
            </div>
            <p class="co-coupon-msg" id="co-cupom-msg"></p>

            <h3>Resumo</h3>
            <div id="co-resumo" class="co-resumo"></div>

            <div id="co-pay" class="co-pay"></div>

            <p class="co-error" id="co-error"></p>

            <button type="submit" class="btn-primary btn-block" id="co-submit">Confirmar pedido</button>
            <div class="panel-message" id="co-help"></div>
        </form>
    `;

    // Dados salvos da conta
    let perfil = null;

    try {
        perfil = JSON.parse(localStorage.getItem("mellya_perfil"));
    } catch {
        perfil = null;
    }

    if (perfil) {
        const end = perfil.endereco || {};
        const fill = (id, value) => { if (value) $(id).value = value; };

        fill("#co-nome", perfil.nome);
        fill("#co-email", perfil.email);
        fill("#co-tel", perfil.telefone);
        fill("#co-cep", end.cep);
        fill("#co-numero", end.numero);
        fill("#co-rua", end.rua);
        fill("#co-comp", end.complemento);
        fill("#co-bairro", end.bairro);
        fill("#co-cidade", end.cidade);
        fill("#co-uf", end.uf);
    }

    renderSummary();
    renderPaymentChoice();

    const help = messageButton(
        "Olá! Estou finalizando meu pedido na Mellya e tenho uma dúvida.",
        "Dúvidas? Fale comigo"
    );

    if (help) $("#co-help").append(help);

    // CEP: preenche o endereço e consulta o frete
    const cep = $("#co-cep");

    cep.addEventListener("input", async () => {
        const digits = cep.value.replace(/\D/g, "").slice(0, 8);

        cep.value = digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;

        updateDelivery();

        if (digits.length !== 8) {
            if (settings.frete?.modo === "superfrete") {
                quoteRun++;
                state.frete = null;
                showFreightHint();
                renderSummary();
            }
            return;
        }

        quoteShipping(digits);

        try {
            const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
            const data = await response.json();

            if (data.erro) return;

            $("#co-rua").value = data.logradouro || $("#co-rua").value;
            $("#co-bairro").value = data.bairro || $("#co-bairro").value;
            $("#co-cidade").value = data.localidade || $("#co-cidade").value;
            $("#co-uf").value = data.uf || $("#co-uf").value;

            updateDelivery();

            $("#co-numero").focus();
        } catch {
            // se falhar, a cliente preenche à mão
        }
    });

    $("#co-cidade").addEventListener("input", updateDelivery);

    updateDelivery();
    showFreightHint();

    if (cep.value.replace(/\D/g, "").length === 8) {
        quoteShipping(cep.value.replace(/\D/g, ""));
    }

    // Cupom
    $("#co-cupom-btn").addEventListener("click", async () => {
        const code = $("#co-cupom").value.trim();
        const message = $("#co-cupom-msg");

        if (!code) {
            state.cupom = null;
            message.textContent = "";
            renderSummary();
            return;
        }

        const { data, error } = await supabase.rpc("validar_cupom", {
            p_codigo: code,
            p_subtotal: cartSubtotal(getCart())
        });

        if (error || !data || !data.valido) {
            state.cupom = null;
            message.className = "co-coupon-msg bad";
            message.textContent = (data && data.mensagem) || "Cupom inválido ou expirado.";
        } else {
            state.cupom = {
                codigo: code,
                desconto: Number(data.desconto) || 0,
                freteGratis: Boolean(data.frete_gratis)
            };
            message.className = "co-coupon-msg ok";
            message.textContent = state.cupom.freteGratis
                ? "Cupom aplicado: frete grátis!"
                : `Cupom aplicado: -${money(data.desconto)}`;
        }

        renderSummary();
    });

    // Cupom já resgatado na loja (ou vindo de um link): aplica sozinho
    let savedCoupon = "";

    try {
        savedCoupon = localStorage.getItem("mellya_cupom") || "";
    } catch {
        savedCoupon = "";
    }

    if (savedCoupon) {
        $("#co-cupom").value = savedCoupon;
        $("#co-cupom-btn").click();
    }

    $("#co-form").addEventListener("submit", submitOrder);
}

async function submitOrder(event) {
    event.preventDefault();

    const cart = getCart();

    if (cart.length === 0) return;

    const submit = $("#co-submit");
    const errorBox = $("#co-error");

    errorBox.textContent = "";

    if (state.entrega === "retirada" && !pickupEligible()) {
        errorBox.textContent = "A retirada na loja não está disponível para o seu CEP ou cidade. Escolha receber pelo Correio.";
        return;
    }

    if (settings.frete?.modo === "superfrete" && state.entrega !== "retirada" && !state.frete) {
        errorBox.textContent = "Digite o CEP e escolha uma opção de frete para continuar.";
        return;
    }

    submit.disabled = true;
    submit.textContent = "Enviando...";

    const customer = {
        nome: $("#co-nome").value.trim(),
        email: $("#co-email").value.trim(),
        tel: $("#co-tel").value.trim()
    };

    const { data, error } = await supabase.rpc("criar_pedido", {
        p_nome: customer.nome,
        p_email: customer.email,
        p_telefone: customer.tel,
        p_endereco: {
            cep: $("#co-cep").value.trim(),
            rua: $("#co-rua").value.trim(),
            numero: $("#co-numero").value.trim(),
            complemento: $("#co-comp").value.trim(),
            bairro: $("#co-bairro").value.trim(),
            cidade: $("#co-cidade").value.trim(),
            uf: $("#co-uf").value.trim().toUpperCase()
        },
        p_itens: cart.map(item => ({
            id: item.id,
            tamanho: item.tamanho,
            cor: item.cor || null,
            quantidade: item.quantidade
        })),
        p_cupom: state.cupom ? state.cupom.codigo : null,
        p_observacao: $("#co-obs").value.trim() || null,
        p_cotacao: state.entrega !== "retirada" && state.frete ? state.frete.cotacao : null,
        p_entrega: state.entrega === "retirada" ? "retirada" : "envio"
    });

    if (error || !data) {
        console.error("Erro ao criar pedido:", error);
        errorBox.textContent =
            (error && error.message) || "Não foi possível enviar o pedido. Tente novamente.";
        submit.disabled = false;
        submit.textContent = "Confirmar pedido";
        return;
    }

    write(CART_KEY, []);
    updateBadges();
    document.dispatchEvent(new CustomEvent("sacola:mudou"));

    // o cupom foi usado: tira do "guardado"
    if (state.cupom) {
        try {
            localStorage.removeItem("mellya_cupom");
        } catch {
            // ignora
        }
    }

    await showConfirmation(data, customer);
}

// Botão de pagamento pelo Mercado Pago (cartão de crédito ou Pix automático)
function mercadoPagoBox(numero, email, second = false) {
    const error = h("p", { class: "co-error" });

    const button = h("button", {
        class: "btn-primary btn-block",
        type: "button",
        text: "Pagar com cartão de crédito ou Pix"
    });

    button.addEventListener("click", async () => {
        button.disabled = true;
        button.textContent = "Abrindo o pagamento...";
        error.textContent = "";

        const { data, error: fnError } = await supabase.functions.invoke("criar-pagamento", {
            body: { numero, email }
        });

        if (fnError || !data || !data.url) {
            let text = "Não foi possível abrir o pagamento agora. Tente de novo ou fale comigo.";
            let status = null;
            let readable = false;

            try {
                status = fnError.context.status;
            } catch {
                status = null;
            }

            try {
                const body = await fnError.context.json();

                if (body && body.error) {
                    text = body.error;
                    readable = true;
                }
            } catch {
                // mantém a mensagem padrão
            }

            console.error("Erro ao abrir o pagamento:", fnError, "código:", status);

            // um código curto ajuda a saber o que aconteceu
            error.textContent = readable
                ? text
                : `${text} (${status ? "código " + status : "sem resposta da função"})`;
            button.disabled = false;
            button.textContent = "Pagar com cartão de crédito ou Pix";
            return;
        }

        location.href = data.url;
    });

    return h(
        "div",
        { class: "pix-box" },
        h("h4", { text: second ? "Ou pague pelo Mercado Pago" : "Pague pelo Mercado Pago" }),
        h("p", {
            class: "pix-note",
            text: "Cartão de crédito (com parcelamento) ou Pix. O pagamento é confirmado automaticamente."
        }),
        button,
        error
    );
}

async function showConfirmation(order, customer) {
    const body = checkoutPanel.body;

    checkoutPanel.title.textContent = `Pedido #${order.numero}`;
    body.innerHTML = "";

    const firstName = customer.nome.split(" ")[0];

    body.append(
        h(
            "div",
            { class: "co-done" },
            h("span", { class: "co-done-mark", text: "✓" }),
            h("h3", { text: "Pedido recebido!" }),
            h("p", {
                text: `Obrigada, ${firstName}! O número do seu pedido é #${order.numero}. Para acompanhar, use esse número e o e-mail ${customer.email}.`
            }),
            h("strong", { class: "co-done-total", text: `Total: ${money(order.total)}` })
        )
    );

    if (order.entrega_tipo === "retirada") body.append(pickupInfoBox());

    const pay = settings.pagamento;
    const chave = String(pay.pix_chave || "").trim();
    const mpOn = Boolean(pay.mercadopago_ativo);

    const pixFirst = state.pagamento === "pix";
    const mpNode = mpOn ? mercadoPagoBox(order.numero, customer.email, pixFirst) : null;
    let pixNode = null;

    if (chave && pay.pix_direto !== false) {
        const payload = pixPayload({
            chave,
            nome: pay.pix_nome,
            cidade: pay.pix_cidade,
            valor: order.total
        });

        const qr = await makeQr(payload);

        const code = h("textarea", { class: "pix-code", readonly: true, rows: "4" });
        code.value = payload;

        const copyButton = h("button", {
            class: "btn-primary btn-block",
            type: "button",
            text: "Copiar código Pix"
        });

        copyButton.addEventListener("click", () => copyText(payload, copyButton));

        pixNode = (
            h(
                "div",
                { class: "pix-box" },
                h("h4", { text: mpOn && !pixFirst ? "Ou pague com Pix direto" : "Pague com Pix" }),
                qr ? h("img", { class: "pix-qr", src: qr, alt: "QR Code Pix" }) : null,
                h("p", { class: "pix-value", text: money(order.total) }),
                h("label", { class: "pix-label", text: "Pix Copia e Cola" }),
                code,
                copyButton,
                h("p", { class: "pix-key", text: `Chave Pix: ${chave}` }),
                h("p", {
                    class: "pix-note",
                    text: "O valor já vem preenchido no código. Confira se continua igual ao total do pedido antes de pagar."
                })
            )
        );
    } else if (!mpOn) {
        body.append(
            h("p", {
                class: "pix-note",
                text: "Vamos te enviar os dados do Pix em instantes. Se preferir, fale comigo pelo botão abaixo."
            })
        );
    }

    // o que a cliente escolheu aparece primeiro
    (pixFirst ? [pixNode, mpNode] : [mpNode, pixNode]).forEach(node => {
        if (node) body.append(node);
    });

    if (pay.aviso_pix) body.append(h("p", { class: "pix-note", text: pay.aviso_pix }));

    const paid = whatsappLink(
        `Olá! Fiz o pagamento do pedido #${order.numero} no valor de ${money(order.total)}.`
    );

    if (paid) {
        body.append(
            h("a", {
                class: "btn-outline btn-block",
                href: paid,
                target: "_blank",
                rel: "noopener",
                text: "Já paguei — avisar a Mellya"
            })
        );
    }

    body.append(
        h("button", {
            class: "btn-outline btn-block",
            type: "button",
            text: "Acompanhar meu pedido",
            onclick: () => {
                closePanel(checkoutPanel.overlay);
                openTrack(order.numero, customer.email);
            }
        })
    );

    const help = messageButton(
        `Olá! Tenho uma dúvida sobre o pedido #${order.numero}.`,
        "Falar com a Mellya"
    );

    if (help) body.append(h("div", { class: "panel-message" }, help));
}

export function openCheckout() {
    if (getCart().length === 0) {
        openCart();
        return;
    }

    buildCheckout();
    openPanel(checkoutPanel);
}

// ==========================================
// ACOMPANHAR PEDIDO
// ==========================================
function formatDate(value) {
    return new Date(value).toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short"
    });
}

function buildTrack(number = "", email = "") {
    const body = trackPanel.body;

    trackPanel.title.textContent = "Acompanhar pedido";
    body.innerHTML = "";

    const numberInput = h("input", {
        id: "tr-numero",
        inputmode: "numeric",
        required: true,
        placeholder: "Ex.: 1001"
    });

    const emailInput = h("input", {
        id: "tr-email",
        type: "email",
        required: true,
        placeholder: "O e-mail usado na compra"
    });

    numberInput.value = number;
    emailInput.value = email;

    const result = h("div", { class: "track-result" });
    const errorBox = h("p", { class: "co-error" });

    const form = h(
        "form",
        { class: "co-form" },
        h("p", {
            class: "track-intro",
            text: "Digite o número do pedido e o e-mail da compra para ver o andamento e o rastreio."
        }),
        h("label", { class: "fld" }, "Número do pedido", numberInput),
        h("label", { class: "fld" }, "E-mail", emailInput),
        errorBox,
        h("button", { class: "btn-primary btn-block", type: "submit", text: "Consultar" })
    );

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        errorBox.textContent = "";
        result.innerHTML = "";

        const { data, error } = await supabase.rpc("consultar_pedido", {
            p_numero: Number(numberInput.value.replace(/\D/g, "")),
            p_email: emailInput.value.trim()
        });

        if (error || !data) {
            errorBox.textContent =
                "Não encontramos esse pedido. Confira o número e o e-mail usados na compra.";
            return;
        }

        renderTrackResult(result, data, emailInput.value.trim());
    });

    body.append(form, result);

    if (number && email) form.requestSubmit();
}

function renderTrackResult(box, order, email = "") {
    box.innerHTML = "";

    const card = h("div", { class: "track-card" });

    card.append(
        h("h3", { text: `Pedido #${order.numero}` }),
        h("p", { class: "track-date", text: `Feito em ${formatDate(order.criado_em)}` })
    );

    if (order.status === "cancelado") {
        card.append(h("p", { class: "track-cancelled", text: STATUS.cancelado }));
    } else {
        const pickup = order.entrega_tipo === "retirada";
        const flow = pickup ? STEPS_RETIRADA : STEPS;
        const current = flow.indexOf(order.status);
        const steps = h("ol", { class: "track-steps" });

        flow.forEach((step, index) => {
            const cls =
                index < current ? "done" : index === current ? "active" : "";

            const label = pickup && step === "entregue" ? "Retirada concluída" : STATUS[step];

            steps.append(h("li", { class: cls }, h("span", { text: label })));
        });

        card.append(steps);
    }

    if (order.entrega_tipo === "retirada") card.append(pickupInfoBox());

    if (order.codigo_rastreio || order.link_rastreio) {
        const info = h("div", { class: "track-code" });

        info.append(h("h4", { text: "Envio" }));

        if (order.transportadora) {
            info.append(h("p", { text: `Transportadora: ${order.transportadora}` }));
        }

        if (order.codigo_rastreio) {
            info.append(h("p", { text: `Código de rastreio: ${order.codigo_rastreio}` }));
        }

        const link = order.link_rastreio || "https://rastreamento.correios.com.br/";

        info.append(
            h("a", {
                class: "btn-outline btn-small",
                href: link,
                target: "_blank",
                rel: "noopener",
                text: "Rastrear encomenda"
            })
        );

        card.append(info);
    }

    const items = h("div", { class: "track-items" }, h("h4", { text: "Itens" }));

    (order.itens || []).forEach(item => {
        items.append(
            sumLine(
                `${item.quantidade}× ${item.nome}${variantText(item)}`,
                money(item.preco * item.quantidade)
            )
        );
    });

    if (Number(order.desconto) > 0) {
        items.append(sumLine("Desconto", `- ${money(order.desconto)}`));
    }

    items.append(
        sumLine("Frete", Number(order.frete) === 0 ? "Grátis" : money(order.frete)),
        sumLine("Total", money(order.total), "sum-total")
    );

    card.append(items);

    const history = Array.isArray(order.historico) ? [...order.historico].reverse() : [];

    if (history.length) {
        const list = h("ul", { class: "track-hist" }, h("h4", { text: "Histórico" }));

        history.forEach(entry => {
            list.append(
                h(
                    "li",
                    {},
                    h("small", { text: formatDate(entry.data) }),
                    h("span", { text: entry.texto || STATUS[entry.status] || "" })
                )
            );
        });

        card.append(list);
    }

    if (order.status === "aguardando_pagamento" && settings.pagamento.mercadopago_ativo && email) {
        card.append(mercadoPagoBox(order.numero, email));
    }

    const help = messageButton(
        `Olá! Gostaria de falar sobre o pedido #${order.numero}.`,
        "Falar com a Mellya"
    );

    if (help) card.append(h("div", { class: "panel-message" }, help));

    box.append(card);
}

export function openTrack(number = "", email = "") {
    buildTrack(String(number || ""), email);
    openPanel(trackPanel);
}

// ==========================================
// INICIAR
// ==========================================
export function initCarrinho() {
    cartPanel = createPanel("Minha sacola", "drawer");
    favPanel = createPanel("Meus favoritos", "drawer");
    checkoutPanel = createPanel("Finalizar pedido", "modal");
    trackPanel = createPanel("Acompanhar pedido", "modal");

    // Botões do cabeçalho (o menu é montado pelo painel)
    document.addEventListener("mellya:acao", (event) => {
        switch (event.detail && event.detail.acao) {
            case "abrir-sacola":
                openCart();
                break;
            case "abrir-favoritos":
                openFavorites();
                break;
            case "abrir-rastreio":
                openTrack();
                break;
        }
    });

    // Vindo da conta: abrir o acompanhamento de um pedido
    document.addEventListener("mellya:rastrear", (event) => {
        const detail = event.detail || {};

        openTrack(detail.numero, detail.email || "");
    });

    document.addEventListener("mellya:cabecalho", updateBadges);

    document.addEventListener("sacola:recarregar", () => {
        updateBadges();

        if (cartPanel && !cartPanel.overlay.hidden) renderCart();
    });

    document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;

        document.querySelectorAll(".panel-overlay:not([hidden])").forEach(overlay => {
            closePanel(overlay);
        });
    });

    updateBadges();
}
