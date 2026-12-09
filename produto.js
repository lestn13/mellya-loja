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
import "./cupom-flutuante.js";
import { h, money, isVideo } from "./util.js";
import { renderReviews } from "./avaliacoes.js";

const root = document.getElementById("produto-root");

// Bolinha de cor ao lado do nome (dourado e prata têm cor própria)
function swatchClass(name) {
    const text = String(name || "").toLowerCase();

    if (text.includes("dour")) return "gold";
    if (text.includes("prat")) return "silver";

    return "other";
}

let product = null;
let media = [];
let mediaIndex = 0;
let selectedSize = null;
let selectedColor = null;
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

    // Variações: estoque por tamanho e cor (quando você cadastra assim no painel)
    const variants = (Array.isArray(product.variantes) ? product.variantes : []).map(v => ({
        tamanho: v.tamanho || "",
        cor: v.cor || "",
        estoque: Number(v.estoque) || 0
    }));

    const hasVariants = variants.length > 0;

    const sizes = hasVariants
        ? [...new Set(variants.map(v => v.tamanho).filter(Boolean))]
        : (Array.isArray(product.tamanhos) ? product.tamanhos : []);

    const colors = hasVariants
        ? [...new Set(variants.map(v => v.cor).filter(Boolean))]
        : (Array.isArray(product.cores) ? product.cores : []);

    const totalStock = hasVariants
        ? variants.reduce((sum, v) => sum + v.estoque, 0)
        : Number(product.estoque) || 0;

    const soldOut = totalStock <= 0;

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
    const minus = h("button", { type: "button", "aria-label": "Diminuir", text: "−" });
    const plus = h("button", { type: "button", "aria-label": "Aumentar", text: "+" });

    const stockEl = h("p", { class: "pp-stock" });
    const sizeBox = h("div", { class: "pm-sizes" });
    const colorBox = h("div", { class: "pm-colors" });

    // A combinação escolhida agora (ou null se ainda falta escolher)
    function selectedVariant() {
        if (!hasVariants) return null;
        if (sizes.length && !selectedSize) return null;
        if (colors.length && !selectedColor) return null;

        return variants.find(v => v.tamanho === (selectedSize || "") && v.cor === (selectedColor || "")) || null;
    }

    function sizeAvailable(size) {
        return !hasVariants || variants.some(v => v.tamanho === size && v.estoque > 0);
    }

    function colorAvailable(color) {
        if (!hasVariants) return true;

        return variants.some(v =>
            v.cor === color &&
            (!sizes.length || v.tamanho === (selectedSize || "")) &&
            v.estoque > 0
        );
    }

    // As cores mostradas dependem do tamanho escolhido
    function renderColors() {
        colorBox.innerHTML = "";

        if (hasVariants && sizes.length > 0 && !selectedSize) {
            colorBox.append(h("span", { class: "pm-hint", text: "Escolha o tamanho para ver as cores disponíveis." }));
            return;
        }

        const list = hasVariants
            ? colors.filter(c => variants.some(v => v.cor === c && (!sizes.length || v.tamanho === selectedSize)))
            : colors;

        list.forEach(color => {
            const available = colorAvailable(color);

            const button = h(
                "button",
                { type: "button", disabled: !available, class: selectedColor === color ? "active" : "" },
                h("span", { class: `pm-swatch ${swatchClass(color)}` }),
                available ? color : `${color} (esgotado)`
            );

            button.addEventListener("click", () => {
                selectedColor = color;
                error.textContent = "";
                refreshSelection();
            });

            colorBox.append(button);
        });
    }

    sizes.forEach(size => {
        const available = sizeAvailable(size);

        const button = h("button", {
            type: "button",
            text: available ? size : `${size} (esgotado)`,
            disabled: !available,
            "data-size": size
        });

        button.addEventListener("click", () => {
            selectedSize = size;

            // se a cor escolhida não existe neste tamanho, limpa
            if (hasVariants && selectedColor && !colorAvailable(selectedColor)) selectedColor = null;

            error.textContent = "";
            refreshSelection();
        });

        sizeBox.append(button);
    });

    // Coloca na sacola (valida a cor e o tamanho)
    function addCurrent() {
        if (colors.length > 0 && !selectedColor) {
            error.textContent = "Escolha uma cor para continuar.";
            return false;
        }

        if (sizes.length > 0 && !selectedSize) {
            error.textContent = "Escolha um tamanho para continuar.";
            return false;
        }

        const variant = selectedVariant();

        if (hasVariants && !variant) {
            error.textContent = "Essa combinação de tamanho e cor não está disponível.";
            return false;
        }

        const stock = hasVariants ? variant.estoque : totalStock;

        if (stock <= 0) {
            error.textContent = "Essa combinação está esgotada.";
            return false;
        }

        const result = addToCart({
            id: product.id,
            nome: product.nome,
            preco: Number(product.preco),
            tamanho: selectedSize,
            cor: selectedColor,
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

    const buy = h("button", { class: "pm-buy", type: "button", text: "Comprar agora" });
    const add = h("button", { class: "pm-add", type: "button", text: "Adicionar à sacola" });
    const fav = h("button", { class: "pm-fav", type: "button", "aria-label": "Favoritar" });

    // Atualiza estoque, quantidade e botões conforme o que foi escolhido
    function refreshSelection() {
        sizeBox.querySelectorAll("button").forEach(b => {
            b.classList.toggle("active", b.dataset.size === selectedSize);
        });

        renderColors();

        const variant = selectedVariant();
        const needChoice = hasVariants && !variant;

        if (needChoice) {
            const missing = [
                sizes.length && !selectedSize ? "o tamanho" : null,
                colors.length && !selectedColor ? "a cor" : null
            ].filter(Boolean).join(" e ");

            stockEl.textContent = soldOut
                ? "Produto esgotado"
                : `${totalStock} ${totalStock === 1 ? "unidade" : "unidades"} no total. Escolha ${missing} para ver quantas há.`;

            stockEl.classList.toggle("out", soldOut);
        } else {
            const stock = hasVariants ? variant.estoque : totalStock;

            stockEl.textContent = stock <= 0
                ? (hasVariants ? "Esgotado nesta combinação" : "Produto esgotado")
                : `${stock} ${stock === 1 ? "unidade disponível" : "unidades disponíveis"}`;

            stockEl.classList.toggle("out", stock <= 0);

            if (quantity > stock) quantity = Math.max(stock, 1);
        }

        qtyValue.textContent = quantity;

        const blocked = needChoice ? soldOut : (hasVariants ? variant.estoque <= 0 : soldOut);

        minus.disabled = blocked;
        plus.disabled = blocked;
        buy.disabled = blocked;
        add.disabled = blocked;
        buy.textContent = blocked ? "Esgotado" : "Comprar agora";
    }

    minus.addEventListener("click", () => {
        if (quantity > 1) {
            quantity--;
            qtyValue.textContent = quantity;
            error.textContent = "";
        }
    });

    plus.addEventListener("click", () => {
        const variant = selectedVariant();

        if (hasVariants && !variant) {
            error.textContent = "Escolha primeiro o tamanho e a cor.";
            return;
        }

        const limit = hasVariants ? variant.estoque : totalStock;

        if (quantity < limit) {
            quantity++;
            qtyValue.textContent = quantity;
            error.textContent = "";
        } else {
            error.textContent = `Temos apenas ${limit} unidade${limit > 1 ? "s" : ""} em estoque.`;
        }
    });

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

    // Nota média (aparece depois que as avaliações carregam)
    const ratingLink = h("a", { class: "pp-rating", href: "#avaliacoes", hidden: true });

    const info = h("div", { class: "pp-info" });

    if (product.categoria) info.append(h("span", { class: "pm-category", text: product.categoria }));

    info.append(
        h("h1", { text: product.nome }),
        h("p", { class: "pm-price", text: money(product.preco) }),
        ratingLink,
        stockEl
    );

    const colorField = h("div", { class: "pm-field" }, h("span", { class: "pm-label", text: "Cor" }), colorBox);
    const sizeField = h("div", { class: "pm-field" }, h("span", { class: "pm-label", text: "Tamanho" }), sizeBox);

    // com estoque por combinação: primeiro o tamanho, depois a cor
    if (hasVariants && sizes.length > 0) {
        info.append(sizeField);
        if (colors.length > 0) info.append(colorField);
    } else {
        if (colors.length > 0) info.append(colorField);
        if (sizes.length > 0) info.append(sizeField);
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

    refreshSelection();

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

    // Avaliações dos clientes, logo abaixo das informações do produto
    const reviewsBox = h("section", { class: "pp-reviews", id: "avaliacoes" });

    root.append(reviewsBox);

    renderReviews(reviewsBox, product, {
        onSummary: ({ media, total }) => {
            if (!total) return;

            ratingLink.hidden = false;
            ratingLink.textContent =
                `${"★".repeat(Math.round(media))}${"☆".repeat(5 - Math.round(media))}  ${String(media).replace(".", ",")} (${total})`;
        }
    });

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
    document.querySelector(".load-error")?.remove();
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
    document.querySelector(".load-error")?.remove();
}

main();
