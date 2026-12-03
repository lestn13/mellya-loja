import { supabase } from "./supabase.js";
import { settings } from "./config.js";
import { h, isVideo } from "./util.js";

const MAX_FILES = 4;
const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

const stars = (n) => "★".repeat(n) + "☆".repeat(5 - n);

const formatDate = (value) => new Date(value).toLocaleDateString("pt-BR");

// ==========================================
// FOTO OU VÍDEO EM TELA GRANDE
// ==========================================
function openLightbox(url) {
    const overlay = h("div", { class: "lightbox" });

    const close = h("button", {
        class: "lightbox-close",
        type: "button",
        "aria-label": "Fechar",
        text: "×"
    });

    const media = isVideo(url)
        ? h("video", { src: url, controls: true, autoplay: true, playsinline: true })
        : h("img", { src: url, alt: "Foto da avaliação" });

    const closeAll = () => {
        overlay.remove();
        document.removeEventListener("keydown", onKey);
    };

    const onKey = (event) => {
        if (event.key === "Escape") closeAll();
    };

    close.addEventListener("click", closeAll);

    overlay.addEventListener("click", (event) => {
        if (event.target === overlay) closeAll();
    });

    document.addEventListener("keydown", onKey);

    overlay.append(close, media);
    document.body.append(overlay);
}

function mediaThumb(url) {
    const thumb = h("button", { class: "rv-thumb", type: "button", "aria-label": "Ver em tela grande" });

    if (isVideo(url)) {
        thumb.append(
            h("video", { src: url, muted: true, preload: "metadata", playsinline: true }),
            h("span", { class: "pp-play", text: "▶" })
        );
    } else {
        thumb.append(h("img", { src: url, alt: "", loading: "lazy" }));
    }

    thumb.addEventListener("click", () => openLightbox(url));

    return thumb;
}

// ==========================================
// REDUZ A FOTO ANTES DE ENVIAR (economiza espaço e tempo)
// ==========================================
async function compressImage(file) {
    try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));

        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);

        canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);

        const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.82));

        return blob || null;
    } catch {
        return IMAGE_TYPES.includes(file.type) ? file : null;
    }
}

// ==========================================
// SEÇÃO DE AVALIAÇÕES NA PÁGINA DO PRODUTO
// ==========================================
export async function renderReviews(container, product, { onSummary } = {}) {
    const config = settings.avaliacoes || {};

    if (config.ativo === false) return;

    const productId = String(product.id);

    const summaryBox = h("div", { class: "rv-summary" });
    const formBox = h("div", { class: "rv-form-box" });
    const listBox = h("div", { class: "rv-list" });

    container.append(
        h("h2", { text: "Avaliações" }),
        summaryBox,
        formBox,
        listBox
    );

    // ----- lista e resumo -----
    async function loadList() {
        const { data, error } = await supabase.rpc("avaliacoes_listar", { p_produto: productId });

        summaryBox.innerHTML = "";
        listBox.innerHTML = "";

        if (error || !data) {
            listBox.append(h("p", { class: "rv-empty", text: "Não foi possível carregar as avaliações agora." }));
            return;
        }

        if (onSummary) onSummary({ media: Number(data.media), total: Number(data.total) });

        if (data.total > 0) {
            summaryBox.append(
                h("strong", { class: "rv-average", text: String(data.media).replace(".", ",") }),
                h("span", { class: "rv-stars", text: stars(Math.round(data.media)) }),
                h("span", { class: "rv-count", text: `${data.total} ${data.total === 1 ? "avaliação" : "avaliações"}` })
            );
        }

        if (!data.itens.length) {
            listBox.append(
                h("p", { class: "rv-empty", text: "Ainda não há avaliações. Seja a primeira pessoa a avaliar esta peça!" })
            );
            return;
        }

        data.itens.forEach(item => {
            const card = h("article", { class: "rv-item" });

            card.append(
                h(
                    "div",
                    { class: "rv-head" },
                    h("span", { class: "rv-stars", text: stars(item.nota) }),
                    h("strong", { text: item.nome }),
                    item.verificada ? h("span", { class: "rv-verified", text: "Compra verificada" }) : null,
                    h("small", { text: formatDate(item.criado_em) })
                )
            );

            if (item.comentario) card.append(h("p", { class: "rv-text", text: item.comentario }));

            if (Array.isArray(item.midias) && item.midias.length) {
                card.append(h("div", { class: "rv-media" }, item.midias.map(mediaThumb)));
            }

            listBox.append(card);
        });
    }

    // ----- formulário -----
    async function renderForm() {
        formBox.innerHTML = "";

        const { data: sessionData } = await supabase.auth.getSession();
        const session = sessionData.session;

        if (!session) {
            const login = h("button", {
                class: "btn-outline",
                type: "button",
                text: "Entrar para avaliar"
            });

            login.addEventListener("click", () => {
                document.dispatchEvent(
                    new CustomEvent("mellya:acao", { detail: { acao: "abrir-conta" } })
                );
            });

            formBox.append(
                h("p", { class: "rv-note", text: "Compartilhe sua opinião com fotos ou vídeos. Entre na sua conta para avaliar." }),
                login
            );
            return;
        }

        const { data: mine } = await supabase.rpc("minha_avaliacao", { p_produto: productId });

        if (mine) {
            const texts = {
                pendente: "Você já avaliou esta peça. Sua avaliação aparece aqui assim que for aprovada. Obrigada!",
                aprovada: "Obrigada! Você já avaliou esta peça.",
                recusada: "Sua avaliação desta peça não foi aprovada."
            };

            formBox.append(h("p", { class: "rv-note", text: texts[mine.status] || texts.pendente }));
            return;
        }

        // Cupom para quem avalia (se você criou um com esse público)
        const { data: bonus } = await supabase.rpc("cupom_para_avaliadores");

        let rating = 0;
        let files = []; // { blob, name, type, preview }

        const starsBox = h("div", { class: "rv-pick" });
        const starButtons = [];

        for (let i = 1; i <= 5; i++) {
            const button = h("button", {
                type: "button",
                "aria-label": `${i} estrela${i > 1 ? "s" : ""}`,
                text: "☆"
            });

            button.addEventListener("click", () => {
                rating = i;
                starButtons.forEach((b, index) => {
                    b.textContent = index < i ? "★" : "☆";
                    b.classList.toggle("on", index < i);
                });
            });

            starButtons.push(button);
            starsBox.append(button);
        }

        const comment = h("textarea", {
            rows: "4",
            maxlength: "1000",
            placeholder: "Conte como é a peça, o acabamento, o brilho..."
        });

        const previews = h("div", { class: "rv-previews" });
        const error = h("p", { class: "co-error" });

        const fileInput = h("input", {
            type: "file",
            accept: "image/*,video/*",
            multiple: true,
            hidden: true
        });

        const addButton = h("button", {
            class: "btn-outline btn-small",
            type: "button",
            text: "📷 Adicionar foto ou vídeo"
        });

        addButton.addEventListener("click", () => fileInput.click());

        function drawPreviews() {
            previews.innerHTML = "";

            files.forEach((file, index) => {
                const box = h("div", { class: "rv-preview" });

                box.append(
                    file.type.startsWith("video/")
                        ? h("video", { src: file.preview, muted: true, preload: "metadata", playsinline: true })
                        : h("img", { src: file.preview, alt: "" })
                );

                const remove = h("button", { type: "button", "aria-label": "Remover", text: "×" });

                remove.addEventListener("click", () => {
                    URL.revokeObjectURL(file.preview);
                    files.splice(index, 1);
                    drawPreviews();
                });

                box.append(remove);
                previews.append(box);
            });

            addButton.hidden = files.length >= MAX_FILES;
        }

        fileInput.addEventListener("change", async () => {
            error.textContent = "";

            for (const file of Array.from(fileInput.files)) {
                if (files.length >= MAX_FILES) {
                    error.textContent = `Você pode enviar no máximo ${MAX_FILES} arquivos.`;
                    break;
                }

                if (file.type.startsWith("image/")) {
                    const blob = await compressImage(file);

                    if (!blob) {
                        error.textContent = `"${file.name}" não pôde ser usada. Envie uma foto JPG, PNG ou WEBP.`;
                        continue;
                    }

                    files.push({ blob, name: file.name, type: blob.type || "image/jpeg", preview: URL.createObjectURL(blob) });
                } else if (VIDEO_TYPES.includes(file.type)) {
                    if (files.some(f => f.type.startsWith("video/"))) {
                        error.textContent = "Envie apenas 1 vídeo por avaliação.";
                        continue;
                    }

                    if (file.size > MAX_VIDEO_BYTES) {
                        error.textContent = "O vídeo deve ter no máximo 25 MB. Grave um vídeo mais curto.";
                        continue;
                    }

                    files.push({ blob: file, name: file.name, type: file.type, preview: URL.createObjectURL(file) });
                } else {
                    error.textContent = `"${file.name}" não é uma foto ou vídeo aceito.`;
                }
            }

            fileInput.value = "";
            drawPreviews();
        });

        const submit = h("button", { class: "btn-primary", type: "submit", text: "Enviar avaliação" });

        const form = h(
            "form",
            { class: "rv-form" },
            h("h3", { text: "Avalie esta peça" }),
            bonus
                ? h("p", {
                      class: "rv-bonus",
                      text: `🎁 Avalie e ganhe: ${bonus.titulo}. O cupom é liberado em "Minha conta → Meus cupons" depois que sua avaliação for aprovada.`
                  })
                : null,
            starsBox,
            comment,
            previews,
            h("div", { class: "rv-actions" }, addButton, fileInput),
            error,
            submit
        );

        form.addEventListener("submit", async (event) => {
            event.preventDefault();

            error.textContent = "";

            if (rating === 0) {
                error.textContent = "Escolha de 1 a 5 estrelas.";
                return;
            }

            submit.disabled = true;
            submit.textContent = "Enviando...";

            try {
                const urls = [];

                for (let i = 0; i < files.length; i++) {
                    const file = files[i];
                    const isVid = file.type.startsWith("video/");
                    const ext = isVid
                        ? (file.type === "video/webm" ? "webm" : file.type === "video/quicktime" ? "mov" : "mp4")
                        : "jpg";

                    const path = `${session.user.id}/${Date.now()}-${i}.${ext}`;

                    const { error: uploadError } = await supabase.storage
                        .from("avaliacoes")
                        .upload(path, file.blob, { contentType: file.type, upsert: false });

                    if (uploadError) throw uploadError;

                    urls.push(supabase.storage.from("avaliacoes").getPublicUrl(path).data.publicUrl);
                }

                const { data, error: rpcError } = await supabase.rpc("avaliar_produto", {
                    p_produto: productId,
                    p_nota: rating,
                    p_comentario: comment.value.trim(),
                    p_midias: urls
                });

                if (rpcError) throw rpcError;

                formBox.innerHTML = "";
                formBox.append(
                    h("p", {
                        class: "rv-note ok",
                        text: data && data.status === "aprovada"
                            ? "Obrigada pela sua avaliação!"
                            : "Obrigada! Sua avaliação foi enviada e aparece aqui assim que for aprovada."
                    })
                );

                loadList();
            } catch (problem) {
                console.error("Erro ao enviar avaliação:", problem);
                error.textContent =
                    (problem && problem.message) || "Não foi possível enviar agora. Tente de novo.";
                submit.disabled = false;
                submit.textContent = "Enviar avaliação";
            }
        });

        formBox.append(form);
        drawPreviews();
    }

    await loadList();
    await renderForm();

    // Se a cliente entrar ou sair da conta, atualiza o formulário
    supabase.auth.onAuthStateChange(() => {
        setTimeout(renderForm, 0);
    });
}
