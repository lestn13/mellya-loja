import { settings, SECOES_PADRAO } from "./config.js";
import { h, safeUrl, safeColor, mediaEl, isVideo } from "./util.js";

// Seções que já existem na página (id do bloco -> id no HTML)
const BUILTIN = {
    banner: "inicio",
    vitrine: "produtos",
    sobre: "sobre"
};

const RATIOS = {
    quadrada: "1 / 1",
    retrato: "4 / 5",
    paisagem: "4 / 3",
    panoramica: "16 / 9",
    original: "auto"
};

// Galeria: várias fotos e vídeos em linha ou grade, do tamanho que você escolher
function buildGallery(block) {
    const section = h("section", { class: "bloco bloco-galeria", id: `bloco-${block.id}` });

    const background = safeColor(block.cor_fundo);
    const color = safeColor(block.cor_texto);
    const num = (value, fallback) => (Number.isFinite(Number(value)) && value !== "" ? Number(value) : fallback);

    if (background) section.style.background = background;
    if (color) section.style.color = color;

    const pad = Math.min(Math.max(num(block.pad_v, 40), 0), 200);

    section.style.paddingTop = `${pad}px`;
    section.style.paddingBottom = `${pad}px`;

    const width = Math.min(Math.max(num(block.largura_pct, 100), 20), 100);
    const ratio = RATIOS[block.proporcao] || RATIOS.quadrada;
    const fixedHeight = Math.min(Math.max(num(block.altura_px, 0), 0), 1200);

    const inner = h("div", { class: "galeria-inner" });

    inner.style.setProperty("--g-width", `${width}%`);
    inner.style.setProperty("--g-cols", String(Math.min(Math.max(num(block.colunas, 3), 1), 6)));
    inner.style.setProperty("--g-cols-m", String(Math.min(Math.max(num(block.colunas_celular, 2), 1), 3)));
    inner.style.setProperty("--g-gap", `${Math.min(Math.max(num(block.espaco, 12), 0), 60)}px`);
    inner.style.setProperty("--g-radius", `${Math.min(Math.max(num(block.cantos, 0), 0), 60)}px`);
    inner.style.setProperty("--g-fit", block.encaixe === "contain" ? "contain" : "cover");
    inner.style.setProperty("--g-ratio", fixedHeight > 0 ? "auto" : ratio);
    inner.style.setProperty("--g-height", fixedHeight > 0 ? `${fixedHeight}px` : "auto");

    if (block.titulo || block.texto) {
        const head = h("div", { class: "bloco-texto galeria-texto" });

        if (block.titulo) head.append(h("h2", { text: block.titulo }));
        if (block.texto) head.append(h("p", { text: block.texto }));

        inner.append(head);
    }

    const grid = h("div", { class: `galeria-grid${ratio === "auto" && fixedHeight === 0 ? " livre" : ""}` });

    (Array.isArray(block.itens) ? block.itens : []).forEach(url => {
        const item = h("figure", {}, mediaEl(url, {
            alt: block.titulo || "",
            controls: true,
            autoplay: false
        }));

        grid.append(item);
    });

    inner.append(grid);
    section.append(inner);

    return section;
}

function buildBlock(block) {
    if (block.layout === "galeria") return buildGallery(block);

    const layout = ["fundo", "lado", "midia", "faixa"].includes(block.layout)
        ? block.layout
        : "fundo";

    const section = h("section", {
        class: `bloco bloco-${layout} alinha-${block.alinhamento === "esquerda" ? "esquerda" : "centro"}`,
        id: `bloco-${block.id}`
    });

    const background = safeColor(block.cor_fundo);
    const color = safeColor(block.cor_texto);
    const height = Number(block.altura) || 0;

    if (background) section.style.background = background;
    if (color) section.style.color = color;
    if (height > 0) section.style.minHeight = `${height}px`;

    // Texto
    const text = h("div", { class: "bloco-texto" });

    if (block.titulo) text.append(h("h2", { text: block.titulo }));
    if (block.texto) text.append(h("p", { text: block.texto }));

    const link = safeUrl(block.botao_link);

    if (block.botao_texto && link) {
        const external = /^https?:/i.test(link);

        text.append(
            h("a", {
                class: "primary-button",
                href: link,
                target: external ? "_blank" : null,
                rel: external ? "noopener" : null,
                text: block.botao_texto
            })
        );
    }

    const hasText = text.childNodes.length > 0;

    // Mídia (foto ou vídeo)
    const mediaSource = String(block.video_link || "").trim() || block.midia;

    const media = mediaSource
        ? mediaEl(mediaSource, {
              alt: block.titulo || "",
              autoplay: layout === "fundo",
              controls: layout !== "fundo"
          })
        : null;

    if (layout === "fundo") {
        if (media) section.append(h("div", { class: "bloco-fundo-media" }, media));

        section.append(h("div", { class: "bloco-overlay" }));

        if (hasText) section.append(text);
    } else if (layout === "lado") {
        section.classList.add(block.lado_midia === "direita" ? "midia-direita" : "midia-esquerda");

        if (media) section.append(h("div", { class: "bloco-media" }, media));
        if (hasText) section.append(text);
    } else if (layout === "midia") {
        if (media) {
            section.append(
                link
                    ? h("a", { class: "bloco-media-full", href: link }, media)
                    : h("div", { class: "bloco-media-full" }, media)
            );
        }

        if (hasText) section.append(text);
    } else if (hasText) {
        section.append(text);
    }

    return section;
}

export function renderSections() {
    const main = document.getElementById("conteudo");

    if (!main) return;

    const list =
        Array.isArray(settings.layout.secoes) && settings.layout.secoes.length
            ? settings.layout.secoes
            : SECOES_PADRAO;

    const builtinNodes = {};

    for (const [key, htmlId] of Object.entries(BUILTIN)) {
        builtinNodes[key] = document.getElementById(htmlId);
    }

    main.querySelectorAll("[data-bloco]").forEach(node => node.remove());

    const placed = new Set();

    list.forEach(item => {
        if (BUILTIN[item.id]) {
            const node = builtinNodes[item.id];

            if (!node) return;

            node.hidden = item.visivel === false;
            node.classList.toggle("hide-mobile", Boolean(item.esconder_celular));
            node.classList.toggle("hide-desktop", Boolean(item.esconder_computador));
            main.append(node);
            placed.add(item.id);
            return;
        }

        if (item.tipo === "bloco" && item.visivel !== false) {
            const node = buildBlock(item);

            node.classList.toggle("hide-mobile", Boolean(item.esconder_celular));
            node.classList.toggle("hide-desktop", Boolean(item.esconder_computador));
            node.dataset.bloco = item.id;
            main.append(node);
        }
    });

    // Seções fixas que faltarem na lista voltam para o final
    for (const key of Object.keys(BUILTIN)) {
        if (!placed.has(key) && builtinNodes[key]) main.append(builtinNodes[key]);
    }
}
