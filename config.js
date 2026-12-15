import { supabase } from "./supabase.js";
import { isVideo } from "./util.js";

// ==========================================
// MENU, ÍCONES E SEÇÕES PADRÃO
// (você muda a ordem e o que aparece pelo painel)
// ==========================================
export const MENU_PADRAO = [
    { id: "inicio", label: "Início", visivel: true },
    { id: "colecoes", label: "Coleções", visivel: true },
    { id: "sobre", label: "Sobre", visivel: false },
    { id: "contato", label: "Contato", visivel: false },
    { id: "rastrear", label: "Rastrear pedido", visivel: true },
    { id: "busca", label: "Pesquisar", visivel: true }
];

export const ICONES_PADRAO = [
    { id: "conta", label: "Minha conta", visivel: true },
    { id: "favoritos", label: "Favoritos", visivel: true },
    { id: "sacola", label: "Sacola", visivel: true }
];

export const SECOES_PADRAO = [
    { id: "banner", tipo: "banner", label: "Banner principal", visivel: true },
    { id: "vitrine", tipo: "vitrine", label: "Vitrine de joias", visivel: true }
];

// ==========================================
// VALORES PADRÃO
// ==========================================
export const DEFAULTS = {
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
    fontes: {
        titulos: "Cormorant Garamond",
        textos: "Jost"
    },
    imagens: {
        logo: "",
        hero_fundo: "",
        hero_fundo_mobile: "",
        hero_esq: "",
        hero_dir: ""
    },
    layout: {
        logo_altura: 64,
        hero_altura: 460,
        sobre_altura: 60,
        colunas: 4,
        mostrar_faixa: true,
        mobile_menu: "linha",
        mobile_logo_altura: 46,
        mobile_hero_altura: 300,
        mobile_colunas: 2,
        mobile_esconder_faixa: false,
        mobile_texto: 100,
        mobile_botoes: 100,
        mobile_foto_cartao: "quadrada",
        mobile_foto_produto: "quadrada",
        mobile_espaco: 65,
        mobile_etiqueta: 85,
        mobile_espaco_topo: 24,
        vitrine_espaco_topo: 40,
        menu: MENU_PADRAO,
        icones: ICONES_PADRAO,
        secoes: SECOES_PADRAO
    },
    contato: {
        whatsapp: "",
        instagram: "",
        email: ""
    },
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
    avaliacoes: {
        ativo: true,
        aprovacao_automatica: false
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

// Objeto "vivo": os outros arquivos leem sempre o valor atual
export const settings = structuredClone(DEFAULTS);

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

export function getPath(object, path) {
    return path.split(".").reduce((acc, key) => acc?.[key], object);
}

// ==========================================
// FONTES DO GOOGLE
// ==========================================
const FONT_SPECS = {
    "Cormorant Garamond": "ital,wght@0,300;0,400;0,500;0,600;1,300;1,400;1,500",
    "Playfair Display": "ital,wght@0,400;0,500;0,600;1,400;1,500",
    "Bodoni Moda": "ital,wght@0,400;0,500;0,600;1,400;1,500",
    "Italiana": "",
    "Marcellus": "",
    "Cinzel": "wght@400;500;600",
    "Jost": "wght@300;400;500;600",
    "Montserrat": "wght@300;400;500;600",
    "Lato": "wght@300;400;700",
    "Nunito Sans": "wght@300;400;600",
    "Poppins": "wght@300;400;500;600"
};

function loadFont(name) {
    const spec = FONT_SPECS[name];

    if (spec === undefined) return;

    const id = "font-" + name.replace(/\s+/g, "-");

    if (document.getElementById(id)) return;

    const link = document.createElement("link");

    link.id = id;
    link.rel = "stylesheet";
    link.href =
        "https://fonts.googleapis.com/css2?family=" +
        name.replace(/ /g, "+") +
        (spec ? ":" + spec : "") +
        "&display=swap";

    document.head.appendChild(link);
}

// ==========================================
// WHATSAPP
// ==========================================
export function whatsappLink(text = "") {
    let number = String(settings.contato.whatsapp || "").replace(/\D/g, "");

    if (!number) return null;

    if (number.length <= 11) number = "55" + number;

    return `https://wa.me/${number}${text ? "?text=" + encodeURIComponent(text) : ""}`;
}

// ==========================================
// APLICAR NA PÁGINA
// ==========================================
const COLOR_VARS = {
    cabecalho: "--header-bg",
    cabecalho_texto: "--header-text",
    icones: "--icon-color",
    faixa: "--strip-bg",
    faixa_texto: "--strip-text",
    destaque: "--gold",
    titulos: "--wine",
    texto: "--text",
    botao: "--button-bg",
    botao_texto: "--button-text",
    fundo_pagina: "--page-bg",
    fundo_hero: "--hero-bg",
    fundo_vitrine: "--products-bg",
    fundo_cards: "--card-bg",
    fundo_sobre: "--about-bg",
    rodape: "--footer-bg",
    rodape_texto: "--footer-text",
    chat: "--chat-color"
};

// Coloca imagem OU vídeo como fundo de um elemento
function applyMediaBackground(node, url) {
    node.querySelector(":scope > .bg-video")?.remove();

    if (url && isVideo(url)) {
        const video = document.createElement("video");

        video.className = "bg-video";
        video.src = url;
        video.autoplay = true;
        video.muted = true;
        video.loop = true;
        video.playsInline = true;

        node.prepend(video);
        node.style.backgroundImage = "";
    } else {
        node.style.backgroundImage = url ? `url(${JSON.stringify(url)})` : "";
    }

    node.classList.toggle("has-image", Boolean(url));
}

export function applySettings() {
    const s = settings;
    const root = document.documentElement.style;

    for (const [key, variable] of Object.entries(COLOR_VARS)) {
        if (s.cores[key]) root.setProperty(variable, s.cores[key]);
    }

    loadFont(s.fontes.titulos);
    loadFont(s.fontes.textos);
    root.setProperty("--font-title", `"${s.fontes.titulos}", serif`);
    root.setProperty("--font-body", `"${s.fontes.textos}", sans-serif`);

    root.setProperty("--logo-height", `${Number(s.layout.logo_altura) || 64}px`);
    root.setProperty("--hero-height", `${Number(s.layout.hero_altura) || 460}px`);
    root.setProperty("--about-pad", `${Number(s.layout.sobre_altura) || 60}px`);
    root.setProperty("--grid-cols", String(Number(s.layout.colunas) || 4));

    // Celular
    root.setProperty("--m-logo-height", `${Number(s.layout.mobile_logo_altura) || 46}px`);
    root.setProperty("--m-hero-height", `${Number(s.layout.mobile_hero_altura) || 300}px`);
    root.setProperty("--m-cols", String(Number(s.layout.mobile_colunas) === 1 ? 1 : 2));

    // Celular: tamanho das letras, dos botões e das fotos
    const ratios = { quadrada: "1 / 1", retrato: "4 / 5", paisagem: "4 / 3", panoramica: "16 / 9" };

    root.setProperty("--ms", String((Number(s.layout.mobile_texto) || 100) / 100));
    root.setProperty("--mb", String((Number(s.layout.mobile_botoes) || 100) / 100));
    root.setProperty("--m-card-ratio", ratios[s.layout.mobile_foto_cartao] || "1 / 1");
    root.setProperty("--m-prod-ratio", ratios[s.layout.mobile_foto_produto] || "1 / 1");
    root.setProperty("--m-space", `${Number(s.layout.mobile_espaco) || 65}px`);
    root.setProperty("--m-pill", String((Number(s.layout.mobile_etiqueta) || 85) / 100));

    // Espaço entre o banner/fotos e o título "Nossas joias"
    const topGap = Number(s.layout.vitrine_espaco_topo);
    const topGapMobile = Number(s.layout.mobile_espaco_topo);

    root.setProperty("--v-top", `${Number.isFinite(topGap) ? Math.max(topGap, 0) : 40}px`);
    root.setProperty("--m-v-top", `${Number.isFinite(topGapMobile) ? Math.max(topGapMobile, 0) : 24}px`);

    // Textos simples
    document.querySelectorAll("[data-conf]").forEach(node => {
        const value = getPath(s, node.dataset.conf);

        if (value === undefined || value === null) return;

        node.textContent = value;
        node.hidden = String(value).trim() === "";
    });

    // Textos com quebra de linha (a última linha vira itálico)
    document.querySelectorAll("[data-conf-lines]").forEach(node => {
        const value = String(getPath(s, node.dataset.confLines) ?? "");
        const lines = value.split("\n");

        node.textContent = "";

        lines.forEach((line, index) => {
            const span = document.createElement("span");

            span.className = "line";
            span.textContent = line;
            node.appendChild(span);

            if (index < lines.length - 1) {
                node.appendChild(document.createElement("br"));
            }
        });
    });

    // Imagens ou vídeos de fundo
    document.querySelectorAll("[data-conf-bg]").forEach(node => {
        applyMediaBackground(node, getPath(s, node.dataset.confBg));
    });

    // Logo
    const logo = document.getElementById("site-logo");

    if (logo && s.imagens.logo) logo.src = s.imagens.logo;

    // Faixa do topo
    const announcement = document.getElementById("announcement");

    if (announcement) {
        announcement.hidden =
            !s.layout.mostrar_faixa || String(s.textos.faixa).trim() === "";

        announcement.classList.toggle("hide-mobile", Boolean(s.layout.mobile_esconder_faixa));
    }

    // Links do rodapé
    const links = document.getElementById("footer-links");

    if (links) {
        links.innerHTML = "";

        const add = (label, href) => {
            const a = document.createElement("a");

            a.textContent = label;
            a.href = href;
            a.target = "_blank";
            a.rel = "noopener";
            links.appendChild(a);
        };

        const wa = whatsappLink();

        if (wa) add("WhatsApp", wa);

        const insta = String(s.contato.instagram || "").trim();

        if (insta) {
            add(
                "Instagram",
                insta.startsWith("http")
                    ? insta
                    : `https://instagram.com/${insta.replace("@", "")}`
            );
        }

        const mail = String(s.contato.email || "").trim();

        if (mail) add("E-mail", `mailto:${mail}`);
    }
}

export async function loadSettings() {
    try {
        const { data, error } = await supabase
            .from("configuracoes")
            .select("dados")
            .eq("id", 1)
            .maybeSingle();

        if (!error && data?.dados) deepMerge(settings, data.dados);
    } catch (error) {
        console.warn("Não foi possível carregar as configurações:", error);
    }

    applySettings();

    document.dispatchEvent(new CustomEvent("mellya:settings"));
}
