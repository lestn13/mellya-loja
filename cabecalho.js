import { supabase } from "./supabase.js";
import { settings, MENU_PADRAO, ICONES_PADRAO } from "./config.js";
import { h, safeUrl } from "./util.js";

// Em qual página estamos? (a página do produto leva para a loja ao escolher coleção/pesquisa)
const onProductPage = /produto\.html$/i.test(location.pathname);
const HOME = onProductPage ? "index.html" : "";

let categories = [];

const ICONS = {
    conta:
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.5-4 3-6 7-6s6.5 2 7 6"/></svg>',
    favoritos:
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5-8.8 11-8.8 11s-8.8-6-8.8-11A4.8 4.8 0 0 1 12 6.5a4.8 4.8 0 0 1 8.8 2.3Z"/></svg>',
    sacola:
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 13H6L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></svg>',
    busca:
        '<svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>'
};

const ICON_INFO = {
    conta: ["abrir-conta", "Minha conta"],
    favoritos: ["abrir-favoritos", "Favoritos"],
    sacola: ["abrir-sacola", "Sacola de compras"]
};

// ==========================================
// PEÇAS DO MENU
// ==========================================
function buildCollections(label) {
    const options = h("div", {
        class: "collections-options",
        id: "collections-options",
        hidden: true
    });

    options.append(
        h("button", { type: "button", "data-category": "Todas", text: "Todas as peças" })
    );

    categories.forEach(name => {
        options.append(h("button", { type: "button", "data-category": name, text: name }));
    });

    return h(
        "div",
        { class: "nav-dropdown" },
        h(
            "button",
            {
                class: "nav-dropdown-button",
                id: "collections-button",
                type: "button",
                "aria-expanded": "false"
            },
            `${label} `,
            h("span", { id: "collections-arrow", text: "⌄" })
        ),
        options
    );
}

function buildSearch() {
    const button = h("button", {
        class: "search-button",
        id: "search-button",
        type: "button",
        "aria-label": "Pesquisar produtos"
    });

    button.innerHTML = ICONS.busca;

    return h(
        "div",
        { class: "search-container" },
        button,
        h(
            "div",
            { class: "search-box", id: "search-box", hidden: true },
            h("input", {
                type: "search",
                id: "product-search",
                placeholder: "O que você procura?"
            })
        )
    );
}

function buildNavItem(item) {
    const label = item.label || "";

    switch (item.id) {
        case "inicio":
            return h("a", { href: `${HOME}#inicio`, text: label });

        case "sobre":
            return h("a", { href: `${HOME}#sobre`, text: label });

        case "contato":
            return h("a", { href: "#contato", text: label });

        case "rastrear":
            return h("button", {
                class: "nav-button",
                type: "button",
                "data-action": "abrir-rastreio",
                text: label
            });

        case "colecoes":
            return buildCollections(label);

        case "busca":
            return buildSearch();

        default: {
            // botões criados por você no painel (levam a um link)
            const href = safeUrl(item.url);

            if (item.tipo !== "link" || !href) return null;

            const external = /^https?:/i.test(href);

            return h("a", {
                href,
                target: external ? "_blank" : null,
                rel: external ? "noopener" : null,
                text: label
            });
        }
    }
}

function buildIcon(item) {
    const info = ICON_INFO[item.id];

    if (!info) return null;

    const button = h("button", {
        type: "button",
        "data-action": info[0],
        "aria-label": info[1],
        title: item.label || info[1]
    });

    button.innerHTML = ICONS[item.id];

    if (item.id === "favoritos") {
        button.append(h("span", { class: "cart-count", id: "fav-count", hidden: true, text: "0" }));
    }

    if (item.id === "sacola") {
        button.append(h("span", { class: "cart-count", id: "cart-count", hidden: true, text: "0" }));
    }

    return button;
}

// ==========================================
// MONTAR O CABEÇALHO
// ==========================================
// Esconder um botão no celular e/ou no computador (escolhido no painel)
function applyVisibility(node, item) {
    if (!node) return;

    node.classList.toggle("hide-mobile", Boolean(item.esconder_celular));
    node.classList.toggle("hide-desktop", Boolean(item.esconder_computador));
}

export function renderHeader() {
    const nav = document.getElementById("site-nav");
    const actions = document.getElementById("site-actions");

    if (!nav || !actions) return;

    const menu =
        Array.isArray(settings.layout.menu) && settings.layout.menu.length
            ? settings.layout.menu
            : MENU_PADRAO;

    const icons =
        Array.isArray(settings.layout.icones) && settings.layout.icones.length
            ? settings.layout.icones
            : ICONES_PADRAO;

    nav.innerHTML = "";
    actions.innerHTML = "";

    menu
        .filter(item => item.visivel !== false)
        .forEach(item => {
            const node = buildNavItem(item);

            applyVisibility(node, item);

            if (node) nav.append(node);
        });

    icons
        .filter(item => item.visivel !== false)
        .forEach(item => {
            const node = buildIcon(item);

            applyVisibility(node, item);

            if (node) actions.append(node);
        });

    // Menu do celular: em linha ou botão ☰
    const header = document.getElementById("site-header");

    if (header) {
        header.classList.toggle("menu-botao", settings.layout.mobile_menu === "botao");

        if (!document.getElementById("menu-toggle")) {
            header.prepend(
                h("button", {
                    id: "menu-toggle",
                    class: "menu-toggle",
                    type: "button",
                    "aria-label": "Abrir menu",
                    "aria-expanded": "false",
                    text: "☰"
                })
            );
        }
    }

    document.dispatchEvent(new CustomEvent("mellya:cabecalho"));
}

// Lista de coleções para o menu
export async function loadMenuCategories() {
    try {
        const [cats, prods] = await Promise.all([
            supabase
                .from("categorias")
                .select("nome")
                .eq("ativo", true)
                .order("ordem")
                .order("nome"),
            supabase.from("produtos").select("categoria").eq("ativo", true)
        ]);

        const used = new Set(
            (prods.data || []).map(p => p.categoria?.trim()).filter(Boolean)
        );

        const ordered = cats.error ? [] : (cats.data || []).map(c => c.nome);

        categories = [
            ...ordered.filter(name => used.has(name)),
            ...[...used]
                .filter(name => !ordered.includes(name))
                .sort((a, b) => a.localeCompare(b, "pt-BR"))
        ];
    } catch (error) {
        console.warn("Não foi possível carregar as coleções:", error);
    }

    renderHeader();
}

// ==========================================
// CLIQUES (valem mesmo depois do menu ser remontado)
// ==========================================
function closeMobileNav() {
    const header = document.getElementById("site-header");
    const toggle = document.getElementById("menu-toggle");

    header?.classList.remove("nav-open");

    if (toggle) {
        toggle.setAttribute("aria-expanded", "false");
        toggle.textContent = "☰";
    }
}

function closeMenus() {
    document.getElementById("collections-options")?.setAttribute("hidden", "");
    document.getElementById("collections-button")?.setAttribute("aria-expanded", "false");
    document.getElementById("search-box")?.setAttribute("hidden", "");
}

function chooseCategory(name) {
    if (onProductPage) {
        location.href = `index.html?colecao=${encodeURIComponent(name)}#produtos`;
        return;
    }

    document.dispatchEvent(new CustomEvent("mellya:colecao", { detail: name }));
    document.getElementById("produtos")?.scrollIntoView({ behavior: "smooth" });
}

document.addEventListener("click", (event) => {
    const menuToggle = event.target.closest("#menu-toggle");

    if (menuToggle) {
        const header = document.getElementById("site-header");
        const open = header.classList.toggle("nav-open");

        menuToggle.setAttribute("aria-expanded", String(open));
        menuToggle.textContent = open ? "✕" : "☰";
        return;
    }

    // tocar num link do menu fecha o menu do celular
    if (event.target.closest(".navigation a, .navigation .nav-button")) closeMobileNav();

    const actionButton = event.target.closest("[data-action]");

    if (actionButton) {
        closeMenus();

        document.dispatchEvent(
            new CustomEvent("mellya:acao", { detail: { acao: actionButton.dataset.action } })
        );
        return;
    }

    const collectionsButton = event.target.closest("#collections-button");

    if (collectionsButton) {
        const options = document.getElementById("collections-options");
        const wasOpen = collectionsButton.getAttribute("aria-expanded") === "true";

        closeMenus();

        if (!wasOpen && options) {
            options.removeAttribute("hidden");
            collectionsButton.setAttribute("aria-expanded", "true");
        }
        return;
    }

    const categoryButton = event.target.closest("#collections-options button[data-category]");

    if (categoryButton) {
        closeMenus();
        chooseCategory(categoryButton.dataset.category);
        return;
    }

    const searchButton = event.target.closest("#search-button");

    if (searchButton) {
        const box = document.getElementById("search-box");
        const wasOpen = box && !box.hasAttribute("hidden");

        closeMenus();

        if (!wasOpen && box) {
            box.removeAttribute("hidden");
            document.getElementById("product-search")?.focus();
        }
        return;
    }

    if (!event.target.closest(".nav-dropdown") && !event.target.closest(".search-container")) {
        closeMenus();
    }
});

document.addEventListener("input", (event) => {
    if (event.target.id !== "product-search" || onProductPage) return;

    document.dispatchEvent(new CustomEvent("mellya:busca", { detail: event.target.value }));
    document.getElementById("produtos")?.scrollIntoView({ behavior: "smooth" });
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenus();

    if (event.target.id === "product-search" && event.key === "Enter" && onProductPage) {
        location.href = `index.html?busca=${encodeURIComponent(event.target.value)}#produtos`;
    }
});

// ==========================================
// ACESSO ESCONDIDO AO PAINEL
// Clique 3 vezes seguidas no símbolo © do rodapé
// ==========================================
document.addEventListener("click", (event) => {
    if (event.target.closest("#admin-secret") && event.detail >= 3) {
        location.href = "admin/index.html";
    }
});

// Monta já com o padrão, depois remonta quando as configurações chegam
renderHeader();
