import { supabase } from "./supabase.js";
import { loadSettings } from "./config.js";
import { renderHeader, loadMenuCategories } from "./cabecalho.js";
import {
    initCarrinho,
    addToCart,
    openCart,
    openCheckout,
    isFavorite,
    toggleFavorite
} from "./carrinho.js";
import "./conta.js";
import "./chat.js";
import { h, money, isVideo } from "./util.js";

const root = document.getElementById("produto-root");

let product = null;
let media = [];
let mediaIndex = 0;
let selectedSize = null;
let quantity = 1;

// Fotos e vídeos do produto, na ordem que você montou no painel
function getMedia(item) {
    if (Array.isArray(item.imagens) && item.imagens.length) return item.imagens;

    return item.imagem_url ? [item.imagem_url] : [];
}

function notFound() {
    root.innerHTML = "";
    root.append(
        h(
            "div",
            { class: "pp-missing" },
            h("h1", { text: "Joia não encontrada" }),
            h("p", { text: "Ela pode ter saído da loja ou o link está incorreto." }),
            h("a", { class: "primary-button", href: "index.html#produtos", text: "Ver todas as joias" })
        )
    );
}

function render() {
    document.title = `${product.nome} | Mellya`;

    media = getMedia(product);

    const stock = Number(product.estoque) || 0;
    const soldOut = stock <= 0;
    const sizes = Array.isArray(product.tamanhos) ? product.tamanhos : [];

    // ---------- GALERIA ----------
    const stage = h("div", { class: "pp-stage" });
    const thumbs = h("div", { class: "pp-thumbs" });

    const prev = h("button", {
        class: "pp-arrow pp-prev",
        type: "button",
        "aria-label": "Anterior",
        text: "‹"
    });

    const next = h("button", {
        class: "pp-arrow pp-next",
        type: "button",
        "aria-label": "Próxima",
        text: "›"
    });

    function show(index) {
        stage.innerHTML = "";

        if (media.length === 0) {
            stage.append(h("div", { class: "pp-placeholder", text: "♡" }));
            return;
        }

        mediaIndex = (index + media.length) % media.length;

        const url = media[mediaIndex];

        if (isVideo(url)) {
            const video = h("video", {
                src: url,
                controls: true,
                playsinline: true,
                preload: "metadata"
            });

            stage.append(video);
        } else {
            stage.append(h("img", { src: url, alt: product.nome }));
        }

        if (media.length > 1) stage.append(prev, next);

        thumbs.querySelectorAll("button").forEach((button, i) => {
            button.classList.toggle("active", i === mediaIndex);
        });
    }

    if (media.length > 1) {
        media.forEach((url, index) => {
            const thumb = h("button", {
                type: "button",
                "aria-label": `Ver ${isVideo(url) ? "vídeo" : "foto"} ${index + 1}`
            });

            if (isVideo(url)) {
                thumb.append(
                    h("video", { src: url, muted: true, preload: "metadata", playsinline: true }),
                    h("span", { class: "pp-play", text: "▶" })
                );
            } else {
                thumb.append(h("img", { src: url, alt: "", loading: "lazy" }));
            }

            thumb.addEventListener("click", () => show(index));
            thumbs.append(thumb);
        });
    }

    prev.addEventListener("click", () => show(mediaIndex - 1));
    next.addEventListener("click", () => show(mediaIndex + 1));

    // ---------- INFORMAÇÕES ----------
    const error = h("p", { class: "pm-error" });

    const qtyValue = h("span", { text: "1" });

    const minus = h("button", { type: "button", "aria-label": "Diminuir", text: "−", disabled: soldOut });
    const plus = h("button", { type: "button", "aria-label": "Aumentar", text: "+", disabled: soldOut });

    minus.addEventListener("click", () => {
        if (quantity > 1) {
            quantity--;
            qtyValue.textContent = quantity;
            error.textContent = "";
        }
    });

    plus.addEventListener("click", () => {
        if (quantity < stock) {
            quantity++;
            qtyValue.textContent = quantity;
            error.textContent = "";
        } else {
            error.textContent =
                `Temos apenas ${stock} unidade${stock > 1 ? "s" : ""} em estoque.`;
        }
    });

    const sizeBox = h("div", { class: "pm-sizes" });

    sizes.forEach(size => {
        const button = h("button", { type: "button", text: size });

        button.addEventListener("click", () => {
            selectedSize = size;
            sizeBox.querySelectorAll("button").forEach(b => {
                b.classList.toggle("active", b === button);
            });
            error.textContent = "";
        });

        sizeBox.append(button);
    });

    // Coloca na sacola (valida o tamanho)
    function addCurrent() {
        if (sizes.length > 0 && !selectedSize) {
            error.textContent = "Escolha um tamanho para continuar.";
            return false;
        }

        const result = addToCart({
            id: product.id,
            nome: product.nome,
            preco: Number(product.preco),
            tamanho: selectedSize,
            quantidade: quantity,
            imagem: media.find(url => !isVideo(url)) || null,
            estoque: stock
        });

        if (!result.ok) {
            error.textContent = result.message;
            return false;
        }

        return true;
    }

    const buy = h("button", {
        class: "pm-buy",
        type: "button",
        text: soldOut ? "Esgotado" : "Comprar agora",
        disabled: soldOut
    });

    const add = h("button", {
        class: "pm-add",
        type: "button",
        text: "Adicionar à sacola",
        disabled: soldOut
    });

    const fav = h("button", { class: "pm-fav", type: "button", "aria-label": "Favoritar" });

    const syncFav = () => {
        const active = isFavorite(product.id);

        fav.textContent = active ? "♥" : "♡";
        fav.classList.toggle("active", active);
    };

    syncFav();
    document.addEventListener("favoritos:mudou", syncFav);
    fav.addEventListener("click", () => toggleFavorite(product.id));

    buy.addEventListener("click", () => {
        if (addCurrent()) openCheckout();
    });

    add.addEventListener("click", () => {
        if (!addCurrent()) return;

        add.textContent = "Adicionado ✓";

        setTimeout(() => {
            add.textContent = "Adicionar à sacola";
        }, 1400);

        openCart();
    });

    const stockText = soldOut
        ? "Produto esgotado"
        : `${stock} ${stock === 1 ? "unidade disponível" : "unidades disponíveis"}`;

    const info = h("div", { class: "pp-info" });

    if (product.categoria) info.append(h("span", { class: "pm-category", text: product.categoria }));

    info.append(
        h("h1", { text: product.nome }),
        h("p", { class: "pm-price", text: money(product.preco) }),
        h("p", { class: `pp-stock${soldOut ? " out" : ""}`, text: stockText })
    );

    if (sizes.length > 0) {
        info.append(
            h("div", { class: "pm-field" }, h("span", { class: "pm-label", text: "Tamanho" }), sizeBox)
        );
    }

    info.append(
        h(
            "div",
            { class: "pm-field" },
            h("span", { class: "pm-label", text: "Quantidade" }),
            h("div", { class: "pm-qty" }, minus, qtyValue, plus)
        ),
        error,
        h("div", { class: "pm-actions" }, buy, add, fav)
    );

    if (product.descricao) {
        info.append(
            h(
                "div",
                { class: "pp-section" },
                h("h3", { text: "Sobre a peça" }),
                h("p", { text: product.descricao })
            )
        );
    }

    if (product.detalhes) {
        info.append(
            h(
                "div",
                { class: "pp-section" },
                h("h3", { text: "Detalhes" }),
                h("p", { text: product.detalhes })
            )
        );
    }

    root.innerHTML = "";

    root.append(
        h("a", { class: "pp-back", href: "index.html#produtos", text: "← Voltar para as joias" }),
        h("div", { class: "pp-grid" }, h("div", { class: "pp-gallery" }, stage, thumbs), info)
    );

    show(0);

    document.addEventListener("keydown", (event) => {
        if (media.length < 2) return;
        if (event.target.matches("input, textarea")) return;

        if (event.key === "ArrowLeft") show(mediaIndex - 1);
        if (event.key === "ArrowRight") show(mediaIndex + 1);
    });
}

async function main() {
    initCarrinho();

    await loadSettings();

    renderHeader();
    loadMenuCategories();

    const year = document.getElementById("year");

    if (year) year.textContent = new Date().getFullYear();

    const id = new URLSearchParams(location.search).get("id");

    if (!id) {
        notFound();
        window.__mellyaOk = true;
        return;
    }

    const { data, error } = await supabase
        .from("produtos")
        .select("*")
        .eq("id", id)
        .eq("ativo", true)
        .maybeSingle();

    if (error || !data) {
        notFound();
    } else {
        product = data;
        render();
    }

    window.__mellyaOk = true;
}

main();
