import { supabase } from "./supabase.js";
import { settings } from "./config.js";
import { h } from "./util.js";

const ID_KEY = "mellya_chat_id";
const NAME_KEY = "mellya_chat_nome";
const EMAIL_KEY = "mellya_chat_email";
const ACTIVE_KEY = "mellya_chat_ativa";
const SEEN_KEY = "mellya_chat_visto";

const CHAT_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v11H9.5L4 20.5v-15Z"/></svg>';

let built = false;
let isOpen = false;
let timer = null;
let messages = [];

let windowEl;
let listEl;
let dotEl;
let identBox;
let nameInput;
let emailInput;
let textInput;
let errorEl;
let sendButton;

// ==========================================
// ARMAZENAMENTO
// ==========================================
function store(key, value) {
    try {
        if (value === undefined) return localStorage.getItem(key);

        localStorage.setItem(key, value);
    } catch {
        // navegador bloqueou o armazenamento
    }

    return null;
}

function newId() {
    if (crypto.randomUUID) return crypto.randomUUID();

    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;

        return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
    });
}

function conversationId() {
    let id = store(ID_KEY);

    if (!id) {
        id = newId();
        store(ID_KEY, id);
    }

    return id;
}

function profileFromAccount() {
    try {
        return JSON.parse(localStorage.getItem("mellya_perfil")) || null;
    } catch {
        return null;
    }
}

function knownName() {
    return store(NAME_KEY) || profileFromAccount()?.nome || "";
}

function knownEmail() {
    return store(EMAIL_KEY) || profileFromAccount()?.email || "";
}

// ==========================================
// MENSAGENS
// ==========================================
const formatTime = (value) =>
    new Date(value).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function renderMessages() {
    if (!listEl) return;

    listEl.innerHTML = "";

    if (settings.chat.boas_vindas) {
        listEl.append(
            h("div", { class: "chat-msg loja" }, h("p", { text: settings.chat.boas_vindas }))
        );
    }

    messages.forEach(message => {
        listEl.append(
            h(
                "div",
                { class: `chat-msg ${message.autor === "loja" ? "loja" : "cliente"}` },
                h("p", { text: message.texto }),
                h("small", { text: formatTime(message.criado_em) })
            )
        );
    });

    listEl.scrollTop = listEl.scrollHeight;
}

function storeMessageCount() {
    return messages.filter(message => message.autor === "loja").length;
}

function updateDot() {
    if (!dotEl) return;

    const seen = Number(store(SEEN_KEY)) || 0;

    dotEl.hidden = isOpen || storeMessageCount() <= seen;

    if (isOpen) store(SEEN_KEY, String(storeMessageCount()));
}

async function refresh() {
    if (store(ACTIVE_KEY) !== "1") return;

    const { data, error } = await supabase.rpc("chat_listar", {
        p_conversa: conversationId()
    });

    if (error || !Array.isArray(data)) return;

    const changed = data.length !== messages.length;

    messages = data;

    if (changed || isOpen) renderMessages();

    updateDot();
}

function schedule() {
    clearTimeout(timer);

    if (store(ACTIVE_KEY) !== "1") return;

    timer = setTimeout(async () => {
        await refresh();
        schedule();
    }, isOpen ? 5000 : 30000);
}

// ==========================================
// ENVIAR
// ==========================================
async function send(event) {
    event.preventDefault();

    const text = textInput.value.trim();

    if (!text) return;

    const name = (nameInput.value || knownName()).trim();
    const email = (emailInput.value || knownEmail()).trim();

    errorEl.textContent = "";

    if (!name) {
        identBox.hidden = false;
        errorEl.textContent = "Diga seu nome para começarmos a conversa.";
        nameInput.focus();
        return;
    }

    sendButton.disabled = true;

    const { error } = await supabase.rpc("chat_enviar", {
        p_conversa: conversationId(),
        p_nome: name,
        p_email: email,
        p_texto: text
    });

    sendButton.disabled = false;

    if (error) {
        errorEl.textContent = error.message || "Não foi possível enviar. Tente de novo.";
        return;
    }

    store(NAME_KEY, name);
    if (email) store(EMAIL_KEY, email);
    store(ACTIVE_KEY, "1");

    identBox.hidden = true;
    textInput.value = "";

    messages.push({ autor: "cliente", texto: text, criado_em: new Date().toISOString() });
    renderMessages();
    schedule();
}

// ==========================================
// ABRIR / FECHAR
// ==========================================
function setOpen(value) {
    isOpen = value;
    windowEl.hidden = !value;

    if (value) {
        identBox.hidden = Boolean(knownName());

        nameInput.value = knownName();
        emailInput.value = knownEmail();

        renderMessages();
        refresh();
        textInput.focus();
    }

    updateDot();
    schedule();
}

// ==========================================
// MONTAR O BOTÃO E A JANELA
// ==========================================
function build() {
    if (built) return;

    built = true;

    const chat = settings.chat;

    const fab = h("button", {
        class: "chat-fab",
        type: "button",
        "aria-label": "Abrir chat",
        title: chat.titulo
    });

    fab.innerHTML = CHAT_ICON;

    dotEl = h("span", { class: "chat-dot", hidden: true });
    fab.append(dotEl);

    nameInput = h("input", { type: "text", placeholder: "Seu nome", maxlength: "60" });
    emailInput = h("input", { type: "email", placeholder: "Seu e-mail (opcional)", maxlength: "120" });

    identBox = h("div", { class: "chat-ident" }, nameInput, emailInput);

    textInput = h("textarea", {
        rows: "2",
        placeholder: "Escreva sua mensagem...",
        maxlength: "1000"
    });

    textInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            $form.requestSubmit();
        }
    });

    sendButton = h("button", { class: "chat-send", type: "submit", "aria-label": "Enviar", text: "➤" });
    errorEl = h("p", { class: "chat-error" });

    const $form = h(
        "form",
        { class: "chat-form" },
        identBox,
        h("div", { class: "chat-input" }, textInput, sendButton),
        errorEl
    );

    $form.addEventListener("submit", send);

    listEl = h("div", { class: "chat-list" });

    const close = h("button", {
        class: "chat-close",
        type: "button",
        "aria-label": "Fechar chat",
        text: "×"
    });

    windowEl = h(
        "div",
        { class: "chat-window", hidden: true },
        h("div", { class: "chat-head" }, h("strong", { text: chat.titulo }), close),
        listEl,
        $form
    );

    const widget = h(
        "div",
        { class: `chat-widget ${chat.posicao === "esquerda" ? "left" : "right"}` },
        windowEl,
        fab
    );

    fab.addEventListener("click", () => setOpen(!isOpen));
    close.addEventListener("click", () => setOpen(false));

    document.body.append(widget);

    // Se já existe conversa, começa a acompanhar as respostas
    if (store(ACTIVE_KEY) === "1") {
        refresh();
        schedule();
    }
}

document.addEventListener("mellya:settings", () => {
    if (settings.chat.ativo) build();
});

document.addEventListener("mellya:acao", (event) => {
    if (event.detail?.acao === "abrir-chat" && built) setOpen(true);
});
