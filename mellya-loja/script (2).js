import { supabase } from "./supabase.js";
import { loadSettings } from "./config.js";
import { renderHeader, loadMenuCategories } from "./cabecalho.js";
import { renderSections } from "./secoes.js";
import { initCarrinho, isFavorite, toggleFavorite } from "./carrinho.js";
import "./conta.js";
import "./chat.js";
import "./cupom-flutuante.js";
import { h, money, isVideo } from "./util.js";

// ==========================================
// VITRINE
// ==========================================
const productsGrid = document.getElementById("products-grid");

let allProducts = [];
let selectedCategory = "Todas";
let searchTerm = "";

function getImages(product) {
    const list =
        Array.isArray(product.imagens) && product.imagens.length
            ? product.imagens
            : product.imagem_url
              ? [product.imagem_url]
              : [];

    return list;
}

// A capa é a primeira FOTO (vídeo não serve de capa)
function getCover(product) {
    return getImages(product).find(url => !isVideo(url)) || null;
}

const productLink = (product) => `produto.html?id=${encodeURIComponent(product.id)}`;

function syncHeart(button, id) {
    const active = isFavorite(id);

    button.textContent = active ? "♥" : "♡";
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
}

function refreshHearts() {
    document.querySelectorAll("[data-fav-id]").forEach(button => {
        syncHeart(button, button.dataset.favId);
    });
}

document.addEventListener("favoritos:mudou", refreshHearts);

function buildProductCard(product) {
    const soldOut = !(Number(product.estoque) > 0);
    const cover = getCover(product);
    const href = productLink(product);

    const heart = h("button", {
        class: "card-heart",
        type: "button",
        "data-fav-id": String(product.id),
        "aria-label": "Favoritar"
    });

    syncHeart(heart, product.id);

    heart.addEventListener("click", () => toggleFavorite(product.id));

    const media = h(
        "div",
        { class: "card-media" },
        h(
            "a",
            { class: "card-link", href, "aria-label": `Ver ${product.nome}` },
            cover
                ? h("img", { src: cover, alt: product.nome, loading: "lazy" })
                : h("div", { class: "store-product-placeholder", text: "♡" })
        ),
        heart
    );

    const info = h(
        "a",
        { class: "store-product-info card-link", href },
        h("h3", { text: product.nome }),
        h("p", { class: "store-product-price", text: money(product.preco) })
    );

    const buy = h("a", {
        class: `card-buy${soldOut ? " is-soldout" : ""}`,
        href,
        text: soldOut ? "Esgotado" : "Comprar"
    });

    return h("article", { class: "store-product-card" }, media, info, buy);
}

function filterStoreProducts() {
    if (!productsGrid) return;

    const term = searchTerm.trim().toLocaleLowerCase("pt-BR");

    const filtered = allProducts.filter(product => {
        const matchesCategory =
            selectedCategory === "Todas" || product.categoria === selectedCategory;

        const matchesSearch =
            (product.nome || "").toLocaleLowerCase("pt-BR").includes(term) ||
            (product.descricao || "").toLocaleLowerCase("pt-BR").includes(term);

        return matchesCategory && matchesSearch;
    });

    productsGrid.innerHTML = "";

    if (filtered.length === 0) {
        productsGrid.append(
            h(
                "div",
                { class: "empty-products" },
                h("p", {
                    text: allProducts.length === 0
                        ? "Nossas novidades estão chegando."
                        : "Nenhuma joia encontrada."
                })
            )
        );
        return;
    }

    filtered.forEach(product => productsGrid.append(buildProductCard(product)));
}

async function loadStoreProducts() {
    if (!productsGrid) return;

    const { data, error } = await supabase
        .from("produtos")
        .select("*")
        .eq("ativo", true)
        .order("criado_em", { ascending: false });

    if (error) {
        console.error("Erro ao carregar produtos:", error);

        productsGrid.innerHTML = "";
        productsGrid.append(
            h(
                "div",
                { class: "empty-products" },
                h("p", { text: "Não foi possível carregar as peças. Tente novamente." })
            )
        );
        return;
    }

    allProducts = data || [];
    filterStoreProducts();
}

// Eventos vindos do menu (coleções e pesquisa)
document.addEventListener("mellya:colecao", (event) => {
    selectedCategory = event.detail || "Todas";
    filterStoreProducts();
});

document.addEventListener("mellya:busca", (event) => {
    searchTerm = event.detail || "";
    filterStoreProducts();
});

// Quando o cabeçalho é montado de novo, devolve o texto da pesquisa
document.addEventListener("mellya:cabecalho", () => {
    const input = document.getElementById("product-search");

    if (input && searchTerm) {
        input.value = searchTerm;
        document.getElementById("search-box")?.removeAttribute("hidden");
    }
});

// ==========================================
// AVISO QUANDO A CLIENTE VOLTA DO MERCADO PAGO
// ==========================================
function showPaymentNotice(params) {
    const order = params.get("pedido");
    const result = params.get("pagamento");

    if (!order || !result) return;

    const messages = {
        ok: `Recebemos o retorno do pagamento do pedido #${order}. Assim que o Mercado Pago confirmar, o status muda para "Pagamento confirmado".`,
        pendente: `O pagamento do pedido #${order} está pendente. Quando for aprovado, o status muda sozinho.`,
        falhou: `O pagamento do pedido #${order} não foi concluído. Você pode tentar de novo em "Rastrear pedido".`
    };

    const text = messages[result];

    if (!text) return;

    const notice = h("div", { class: "pay-notice" }, text);

    const track = h("button", { type: "button", text: "Rastrear pedido" });

    track.addEventListener("click", () => {
        document.dispatchEvent(
            new CustomEvent("mellya:rastrear", { detail: { numero: order, email: "" } })
        );
    });

    notice.append(track);
    document.body.prepend(notice);

    // limpa o endereço para o aviso não voltar ao atualizar a página
    history.replaceState(null, "", location.pathname + location.hash);
}

// ==========================================
// INICIAR
// ==========================================
async function main() {
    initCarrinho();

    // Vindo da página de um produto com uma coleção ou pesquisa escolhida
    const params = new URLSearchParams(location.search);

    selectedCategory = params.get("colecao") || "Todas";
    searchTerm = params.get("busca") || "";

    await loadSettings();

    renderHeader();
    renderSections();

    const searchInput = document.getElementById("product-search");

    if (searchInput && searchTerm) searchInput.value = searchTerm;

    loadMenuCategories();
    loadStoreProducts();

    const year = document.getElementById("year");

    if (year) year.textContent = new Date().getFullYear();

    showPaymentNotice(params);

    window.__mellyaOk = true;
    document.querySelector(".load-error")?.remove();
}

main();
