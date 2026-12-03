import { supabase } from "./supabase.js";
import { h, safeColor } from "./util.js";

const SAVED_KEY = "mellya_cupom";
const ONE_DAY = 24 * 60 * 60 * 1000;

function saveCode(code) {
    try {
        localStorage.setItem(SAVED_KEY, code);
    } catch {
        // navegador bloqueou o armazenamento
    }
}

function notice(text) {
    const box = h("div", { class: "cp-toast", text });

    document.body.append(box);

    setTimeout(() => box.remove(), 6000);
}

// ==========================================
// LINK COM CUPOM:  loja/?cupom=CODIGO
// ==========================================
(function readCouponFromLink() {
    const params = new URLSearchParams(location.search);
    const code = (params.get("cupom") || "").trim().toUpperCase();

    if (!code) return;

    saveCode(code);
    notice(`Cupom ${code} salvo! Ele será aplicado automaticamente no pagamento.`);

    params.delete("cupom");

    const rest = params.toString();

    history.replaceState(null, "", location.pathname + (rest ? `?${rest}` : "") + location.hash);
})();

// ==========================================
// CUPOM FLUTUANTE
// ==========================================
const POSITIONS = [
    "inferior-esquerda", "inferior-centro", "inferior-direita",
    "superior-esquerda", "superior-centro", "superior-direita", "centro"
];

function closedRecently(id) {
    try {
        return Date.now() - Number(localStorage.getItem(`mellya_cupom_fechado_${id}`) || 0) < ONE_DAY;
    } catch {
        return false;
    }
}

function redeemed(id) {
    try {
        return localStorage.getItem(`mellya_cupom_resgatado_${id}`) === "1";
    } catch {
        return false;
    }
}

async function copyText(text, button) {
    try {
        await navigator.clipboard.writeText(text);
    } catch {
        const area = h("textarea", { style: "position:fixed;opacity:0" });

        area.value = text;
        document.body.append(area);
        area.select();
        document.execCommand("copy");
        area.remove();
    }

    const original = button.textContent;

    button.textContent = "Copiado ✓";
    setTimeout(() => { button.textContent = original; }, 1600);
}

function build(coupon) {
    const position = POSITIONS.includes(coupon.posicao) ? coupon.posicao : "inferior-esquerda";

    const box = h("aside", { class: `cupom-flutuante pos-${position}`, role: "dialog", "aria-label": "Cupom" });

    box.style.setProperty("--cp-bg", safeColor(coupon.cor_fundo, "#350C0D"));
    box.style.setProperty("--cp-fg", safeColor(coupon.cor_texto, "#FFFFFF"));
    box.style.setProperty("--cp-btn", safeColor(coupon.cor_botao, "#C6A15B"));

    const wrapper = position === "centro" ? h("div", { class: "cupom-overlay" }, box) : box;

    const close = h("button", { class: "cp-close", type: "button", "aria-label": "Fechar", text: "×" });

    close.addEventListener("click", () => {
        try {
            localStorage.setItem(`mellya_cupom_fechado_${coupon.id}`, String(Date.now()));
        } catch {
            // ignora
        }

        wrapper.remove();
    });

    const message = h("p", { class: "cp-msg" });

    const button = h("button", { class: "cp-button", type: "button", text: coupon.texto_botao });

    button.addEventListener("click", async () => {
        button.disabled = true;
        message.textContent = "";

        const { data, error } = await supabase.rpc("resgatar_cupom", { p_id: coupon.id });

        if (error || !data || !data.ok) {
            const text = (data && data.mensagem) || "Não foi possível resgatar agora. Tente de novo.";

            message.textContent = text;
            button.disabled = false;

            if (/conta/i.test(text)) {
                button.textContent = "Entrar na minha conta";
                button.onclick = () => {
                    document.dispatchEvent(new CustomEvent("mellya:acao", { detail: { acao: "abrir-conta" } }));
                };
            }
            return;
        }

        saveCode(data.codigo);

        try {
            localStorage.setItem(`mellya_cupom_resgatado_${coupon.id}`, "1");
        } catch {
            // ignora
        }

        const copy = h("button", { class: "cp-button", type: "button", text: "Copiar código" });

        copy.addEventListener("click", () => copyText(data.codigo, copy));

        box.querySelector(".cp-body").replaceChildren(
            h("strong", { class: "cp-title", text: "Cupom resgatado! 🎉" }),
            h("div", { class: "cp-code", text: data.codigo }),
            h("p", { class: "cp-desc", text: "Ele já fica guardado e é aplicado automaticamente no pagamento." }),
            copy
        );
    });

    box.append(
        close,
        h(
            "div",
            { class: "cp-body" },
            h("strong", { class: "cp-title", text: coupon.titulo }),
            coupon.descricao ? h("p", { class: "cp-desc", text: coupon.descricao }) : null,
            button,
            message
        )
    );

    document.body.append(wrapper);
}

async function start() {
    const { data, error } = await supabase.rpc("cupons_vitrine");

    if (error || !Array.isArray(data) || data.length === 0) return;

    const coupon = data[0];

    if (closedRecently(coupon.id) || redeemed(coupon.id)) return;

    setTimeout(() => build(coupon), Math.max(0, Number(coupon.atraso_s) || 0) * 1000);
}

start();
