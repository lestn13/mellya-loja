import { supabase } from "./supabase.js";

// ==========================================
// PRODUTOS NO PAINEL MELLYA
// Nome, descrição, preço, estoque, categoria,
// tamanhos, galeria de fotos e visibilidade
// ==========================================

const addProductButton = document.getElementById("add-product-button");
const productsList = document.getElementById("products-list");

const MAX_IMAGES = 8;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/webm"];
const MAX_VIDEO_SIZE = 50 * 1024 * 1024; // 50 MB

const isVideoUrl = (url) => /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(String(url || ""));
const SUGGESTED_CATEGORIES = [
  "Colares", "Brincos", "Pulseiras", "Anéis", "Conjuntos", "Outros"
];

let editingProductId = null;

// Estoque por tamanho e cor: [{ tamanho, cor, estoque }]
let variants = [];

// Fotos do produto em edição.
// Cada item: { url } (já enviada) ou { file, preview } (nova)
let images = [];

// ------------------------------------------
// ESTILOS
// ------------------------------------------
const productStyle = document.createElement("style");

productStyle.textContent = `
.products-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 20px;
  margin-top: 25px;
}

.products-list > p,
.products-list > .empty-state {
  grid-column: 1 / -1;
}

.product-card {
  background: white;
  border: 1px solid #EEE7E1;
  border-radius: 10px;
  overflow: hidden;
  position: relative;
}

.product-card.is-hidden img {
  opacity: .45;
}

.product-card img {
  width: 100%;
  height: 210px;
  object-fit: cover;
  background: #F4EEE5;
  display: block;
}

.product-badge {
  position: absolute;
  top: 10px;
  left: 10px;
  background: #350C0D;
  color: white;
  font-size: 9px;
  letter-spacing: 1px;
  padding: 5px 9px;
  border-radius: 20px;
}

.product-info {
  padding: 15px;
}

.product-info h3 {
  color: #350C0D;
  margin: 0 0 8px;
}

.product-info p {
  color: #8B7C79;
  font-size: 13px;
  margin-bottom: 4px;
}

.product-price {
  color: #350C0D;
  font-weight: 600;
  font-size: 18px;
  margin: 6px 0;
}

.product-actions {
  display: flex;
  gap: 8px;
  margin-top: 15px;
}

.product-actions button {
  flex: 1;
  padding: 9px;
  border: 0;
  border-radius: 5px;
  cursor: pointer;
}

.edit-product {
  background: #F4EEE5;
  color: #350C0D;
}

.delete-product {
  background: #F8E8E8;
  color: #A52A2A;
}

.product-modal {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(0,0,0,.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 15px;
}

.product-form-card {
  background: white;
  width: 100%;
  max-width: 560px;
  max-height: 92vh;
  overflow-y: auto;
  padding: 25px;
  border-radius: 10px;
}

.product-form-card h2 {
  color: #350C0D;
  font-family: "Cormorant Garamond", serif;
  font-size: 30px;
}

.product-form-card label {
  display: block;
  margin: 15px 0 6px;
  color: #350C0D;
  font-size: 13px;
}

.product-form-card input[type="text"],
.product-form-card input[type="number"],
.product-form-card textarea {
  width: 100%;
  padding: 12px;
  border: 1px solid #E5DCD4;
  border-radius: 5px;
  font-family: Montserrat, sans-serif;
}

.form-hint {
  font-size: 11px;
  color: #8B7C79;
  margin-top: 5px;
  line-height: 1.5;
}

.variant-row {
  display: grid;
  grid-template-columns: 1fr 1fr 90px 34px;
  gap: 8px;
  margin-bottom: 8px;
}

.variant-head {
  font-size: 10px;
  font-weight: 600;
  color: #8B7C79;
  letter-spacing: 1px;
  text-transform: uppercase;
}

.variant-row input {
  width: 100%;
  padding: 10px;
  border: 1px solid #E5DCD4;
  border-radius: 5px;
  font-family: Montserrat, sans-serif;
  font-size: 12px;
}

.variant-row button {
  border: 0;
  border-radius: 5px;
  background: #F8E8E8;
  color: #A52A2A;
  cursor: pointer;
}

.variant-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 10px 0 4px;
}

.variant-btn {
  padding: 10px 14px;
  border: 0;
  border-radius: 5px;
  background: #F4EEE5;
  color: #350C0D;
  font-size: 12px;
  cursor: pointer;
}

.variant-clear { background: #F8E8E8; color: #A52A2A; }

.variant-total {
  margin-top: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #350C0D;
}

.color-options {
  display: flex;
  gap: 22px;
  margin-bottom: 8px;
}

.color-check {
  display: flex !important;
  align-items: center;
  gap: 8px;
  margin: 6px 0 !important;
}

.color-check input {
  width: auto !important;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.checkbox-line {
  display: flex !important;
  align-items: center;
  gap: 10px;
  margin-top: 20px !important;
}

.checkbox-line input {
  width: 18px;
  height: 18px;
}

.gallery-editor {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
  gap: 10px;
  margin-top: 10px;
}

.gallery-item {
  position: relative;
  border: 1px solid #E5DCD4;
  border-radius: 8px;
  overflow: hidden;
  background: #FAF8F5;
}

.gallery-item img,
.gallery-item video {
  width: 100%;
  height: 100px;
  object-fit: cover;
  display: block;
}

.gallery-cover {
  position: absolute;
  top: 5px;
  left: 5px;
  background: #C6A15B;
  color: white;
  font-size: 9px;
  padding: 3px 7px;
  border-radius: 20px;
}

.gallery-controls {
  display: flex;
}

.gallery-controls button {
  flex: 1;
  border: 0;
  padding: 6px 0;
  background: #F4EEE5;
  color: #350C0D;
  cursor: pointer;
  font-size: 12px;
}

.gallery-controls button:hover {
  background: #E8D5D0;
}

.gallery-controls .remove-image {
  background: #F8E8E8;
  color: #A52A2A;
}

.product-form-buttons {
  display: flex;
  gap: 10px;
  margin-top: 25px;
}

.product-form-buttons button {
  flex: 1;
  padding: 13px;
  border: 0;
  border-radius: 5px;
  cursor: pointer;
}

.save-product {
  background: #350C0D;
  color: white;
}

.save-product:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.cancel-product {
  background: #F4EEE5;
  color: #350C0D;
}

@media(max-width: 500px) {
  .product-form-card {
    padding: 18px;
  }

  .form-row {
    grid-template-columns: 1fr;
  }
}
`;

document.head.appendChild(productStyle);

// ------------------------------------------
// FORMULÁRIO (JANELA)
// ------------------------------------------
const productModal = document.createElement("div");

productModal.className = "product-modal";
productModal.style.display = "none";

productModal.innerHTML = `
  <div class="product-form-card">
    <h2 id="product-form-title">Adicionar produto</h2>

    <form id="product-form">

      <label for="product-name">Nome da joia *</label>
      <input id="product-name" type="text" required
        placeholder="Ex.: Colar dourado">

      <label for="product-description">Descrição</label>
      <textarea id="product-description" rows="4"
        placeholder="Conte a história da peça, o acabamento..."></textarea>

      <label for="product-details">Detalhes (material, medidas, cuidados)</label>
      <textarea id="product-details" rows="4"
        placeholder="Ex.: Aço inox dourado. Hipoalergênica. Não use no banho..."></textarea>

      <div class="form-row">
        <div>
          <label for="product-price">Preço (R$) *</label>
          <input id="product-price" type="number"
            min="0" step="0.01" required placeholder="0,00">
        </div>

        <div>
          <label for="product-stock">Quantidade em estoque *</label>
          <input id="product-stock" type="number"
            min="0" step="1" required value="1">
        </div>
      </div>

      <label for="product-category">Categoria</label>
      <input id="product-category" type="text"
        list="category-suggestions"
        placeholder="Escolha ou digite uma nova">
      <datalist id="category-suggestions"></datalist>

      <label for="product-sizes">Tamanhos disponíveis</label>
      <input id="product-sizes" type="text"
        placeholder="Ex.: 14, 16, 18, 20">
      <p class="form-hint">
        Separe por vírgula. Deixe vazio se a peça tem tamanho único.
        O cliente só poderá escolher entre os tamanhos que você digitar.
      </p>

      <label>Cores disponíveis (o cliente escolhe na hora de comprar)</label>
      <div class="color-options">
        <label class="color-check"><input type="checkbox" id="color-gold"> Dourado</label>
        <label class="color-check"><input type="checkbox" id="color-silver"> Prata</label>
      </div>
      <input id="product-colors-extra" type="text"
        placeholder="Outras cores (separe por vírgula). Ex.: Rosé, Preto">
      <p class="form-hint">
        Marque as cores que esta peça tem. Deixe tudo vazio se ela tem uma cor só.
      </p>

      <label>Quantidade de cada tamanho e cor (opcional)</label>
      <p class="form-hint">
        Use quando o estoque muda conforme o tamanho e a cor (ex.: brincos). Preencha os tamanhos e marque as cores
        acima, clique em "Criar combinações" e digite a quantidade de cada uma. O cliente só vê as cores que existem
        para o tamanho que escolher. O estoque total passa a ser a soma.
      </p>
      <div id="variants-editor"></div>
      <div class="variant-actions">
        <button type="button" class="variant-btn" id="variants-generate">Criar combinações</button>
        <button type="button" class="variant-btn" id="variants-add">+ Adicionar linha</button>
        <button type="button" class="variant-btn variant-clear" id="variants-clear">Limpar tudo</button>
      </div>

      <label for="product-images">Galeria de fotos e vídeos</label>
      <input id="product-images" type="file" multiple
        accept="image/jpeg,image/png,image/webp,video/mp4,video/webm">
      <p class="form-hint">
        Até ${MAX_IMAGES} arquivos. Fotos: JPG, PNG ou WEBP (máximo 5 MB). Vídeos: MP4 ou WEBM (máximo 50 MB).
        A primeira FOTO é a capa da loja. Use ◀ ▶ para mudar a ordem e ✕ para remover.
      </p>

      <div class="gallery-editor" id="gallery-editor"></div>

      <label class="checkbox-line" for="product-active">
        <input id="product-active" type="checkbox" checked>
        Mostrar este produto na loja
      </label>

      <div class="product-form-buttons">
        <button type="submit" class="save-product" id="save-product-button">
          Salvar produto
        </button>

        <button type="button" class="cancel-product" id="cancel-product">
          Cancelar
        </button>
      </div>

    </form>
  </div>
`;

document.body.appendChild(productModal);

const productForm = document.getElementById("product-form");
const galleryEditor = document.getElementById("gallery-editor");
const imagesInput = document.getElementById("product-images");

// ------------------------------------------
// EDITOR DA GALERIA
// ------------------------------------------
function renderGalleryEditor() {
  galleryEditor.innerHTML = "";

  if (images.length === 0) {
    const empty = document.createElement("p");
    empty.className = "form-hint";
    empty.style.gridColumn = "1 / -1";
    empty.textContent = "Nenhuma foto adicionada ainda.";
    galleryEditor.appendChild(empty);
    return;
  }

  images.forEach((item, index) => {
    const box = document.createElement("div");
    box.className = "gallery-item";

    const source = item.preview || item.url;
    const itemIsVideo = item.file ? item.file.type.startsWith("video/") : isVideoUrl(item.url);

    const img = document.createElement(itemIsVideo ? "video" : "img");
    img.src = source;

    if (itemIsVideo) {
      img.muted = true;
      img.preload = "metadata";
    } else {
      img.alt = `Foto ${index + 1}`;
    }

    box.appendChild(img);

    if (index === 0) {
      const cover = document.createElement("span");
      cover.className = "gallery-cover";
      cover.textContent = "Capa";
      box.appendChild(cover);
    }

    const controls = document.createElement("div");
    controls.className = "gallery-controls";

    const left = document.createElement("button");
    left.type = "button";
    left.textContent = "◀";
    left.title = "Mover para a esquerda";
    left.disabled = index === 0;
    left.addEventListener("click", () => moveImage(index, -1));

    const right = document.createElement("button");
    right.type = "button";
    right.textContent = "▶";
    right.title = "Mover para a direita";
    right.disabled = index === images.length - 1;
    right.addEventListener("click", () => moveImage(index, 1));

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-image";
    remove.textContent = "✕";
    remove.title = "Remover foto";
    remove.addEventListener("click", () => removeImage(index));

    controls.append(left, remove, right);
    box.appendChild(controls);

    galleryEditor.appendChild(box);
  });
}

function moveImage(index, direction) {
  const newIndex = index + direction;

  if (newIndex < 0 || newIndex >= images.length) return;

  [images[index], images[newIndex]] = [images[newIndex], images[index]];
  renderGalleryEditor();
}

function removeImage(index) {
  const [removed] = images.splice(index, 1);

  if (removed?.preview) URL.revokeObjectURL(removed.preview);

  renderGalleryEditor();
}

function clearImages() {
  images.forEach(item => {
    if (item.preview) URL.revokeObjectURL(item.preview);
  });

  images = [];
}

imagesInput.addEventListener("change", () => {
  const files = Array.from(imagesInput.files);

  for (const file of files) {
    if (images.length >= MAX_IMAGES) {
      alert(`Você pode ter no máximo ${MAX_IMAGES} fotos por produto.`);
      break;
    }

    const fileIsVideo = VIDEO_TYPES.includes(file.type);

    if (!ALLOWED_TYPES.includes(file.type) && !fileIsVideo) {
      alert(`"${file.name}" não foi adicionado. Use foto JPG/PNG/WEBP ou vídeo MP4/WEBM.`);
      continue;
    }

    if (file.size > (fileIsVideo ? MAX_VIDEO_SIZE : MAX_IMAGE_SIZE)) {
      alert(`"${file.name}" passa de ${fileIsVideo ? "50" : "5"} MB e não foi adicionado.`);
      continue;
    }

    images.push({ file, preview: URL.createObjectURL(file) });
  }

  imagesInput.value = "";
  renderGalleryEditor();
});

// ------------------------------------------
// ABRIR E FECHAR O FORMULÁRIO
// ------------------------------------------
async function fillCategorySuggestions() {
  const datalist = document.getElementById("category-suggestions");
  const categories = new Set();

  // Primeiro as categorias criadas na aba "Categorias"
  const { data: created } = await supabase
    .from("categorias")
    .select("nome")
    .order("ordem")
    .order("nome");

  (created || []).forEach(row => categories.add(row.nome));

  // Se ainda não criou nenhuma, sugere as mais comuns
  if (categories.size === 0) {
    SUGGESTED_CATEGORIES.forEach(name => categories.add(name));
  }

  const { data } = await supabase.from("produtos").select("categoria");

  (data || []).forEach(row => {
    if (row.categoria && row.categoria.trim()) {
      categories.add(row.categoria.trim());
    }
  });

  datalist.innerHTML = "";

  [...categories]
    .forEach(category => {
      const option = document.createElement("option");
      option.value = category;
      datalist.appendChild(option);
    });
}

// ------------------------------------------
// ESTOQUE POR TAMANHO E COR
// ------------------------------------------
function variantsTotal() {
  return variants.reduce((sum, v) => sum + (parseInt(v.estoque, 10) || 0), 0);
}

function syncStockField() {
  const stockInput = document.getElementById("product-stock");

  if (variants.length > 0) {
    stockInput.value = variantsTotal();
    stockInput.readOnly = true;
    stockInput.title = "Soma das quantidades de cada tamanho e cor";
  } else {
    stockInput.readOnly = false;
    stockInput.title = "";
  }
}

function renderVariants() {
  const box = document.getElementById("variants-editor");

  box.innerHTML = "";

  if (variants.length === 0) {
    const empty = document.createElement("p");

    empty.className = "form-hint";
    empty.textContent = "Nenhuma combinação criada. Vale o campo 'Quantidade em estoque' acima.";
    box.appendChild(empty);
    syncStockField();
    return;
  }

  const head = document.createElement("div");

  head.className = "variant-row variant-head";
  head.innerHTML = "<span>Tamanho</span><span>Cor</span><span>Qtde</span><span></span>";
  box.appendChild(head);

  const total = document.createElement("div");

  total.className = "variant-total";

  const updateTotal = () => {
    total.textContent = `Estoque total: ${variantsTotal()} unidade(s)`;
    syncStockField();
  };

  variants.forEach((variant, index) => {
    const row = document.createElement("div");

    row.className = "variant-row";

    const size = document.createElement("input");
    size.type = "text";
    size.placeholder = "Ex.: Pequeno";
    size.value = variant.tamanho || "";
    size.addEventListener("input", () => { variant.tamanho = size.value; });

    const color = document.createElement("input");
    color.type = "text";
    color.placeholder = "Ex.: Dourado";
    color.value = variant.cor || "";
    color.addEventListener("input", () => { variant.cor = color.value; });

    const quantity = document.createElement("input");
    quantity.type = "number";
    quantity.min = "0";
    quantity.step = "1";
    quantity.value = String(variant.estoque ?? 0);
    quantity.addEventListener("input", () => {
      variant.estoque = Math.max(0, parseInt(quantity.value, 10) || 0);
      updateTotal();
    });

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "✕";
    remove.title = "Remover esta linha";
    remove.addEventListener("click", () => {
      variants.splice(index, 1);
      renderVariants();
    });

    row.append(size, color, quantity, remove);
    box.appendChild(row);
  });

  box.appendChild(total);
  updateTotal();
}

// Monta todas as combinações dos tamanhos e cores marcados acima
function generateVariants() {
  const sizes = parseSizes(document.getElementById("product-sizes").value);

  const colors = [...new Set([
    ...(document.getElementById("color-gold").checked ? ["Dourado"] : []),
    ...(document.getElementById("color-silver").checked ? ["Prata"] : []),
    ...parseSizes(document.getElementById("product-colors-extra").value)
  ])];

  if (sizes.length === 0 && colors.length === 0) {
    alert("Preencha os tamanhos e/ou marque as cores acima primeiro.");
    return;
  }

  // mantém as quantidades já digitadas das combinações que continuam
  const existing = new Map(variants.map(v => [`${v.tamanho}|${v.cor}`, v]));
  const next = [];

  (sizes.length ? sizes : [""]).forEach(size => {
    (colors.length ? colors : [""]).forEach(color => {
      next.push(existing.get(`${size}|${color}`) || { tamanho: size, cor: color, estoque: 0 });
    });
  });

  variants = next;
  renderVariants();
}

document.getElementById("variants-generate").addEventListener("click", generateVariants);

document.getElementById("variants-add").addEventListener("click", () => {
  variants.push({ tamanho: "", cor: "", estoque: 0 });
  renderVariants();
});

document.getElementById("variants-clear").addEventListener("click", () => {
  if (variants.length === 0 || confirm("Apagar todas as combinações?")) {
    variants = [];
    renderVariants();
  }
});

function openProductForm(product = null) {
  productForm.reset();
  clearImages();

  editingProductId = product ? product.id : null;

  document.getElementById("product-form-title").textContent =
    product ? "Editar produto" : "Adicionar produto";

  document.getElementById("product-name").value = product?.nome || "";
  document.getElementById("product-description").value = product?.descricao || "";
  document.getElementById("product-details").value = product?.detalhes || "";
  document.getElementById("product-price").value = product?.preco ?? "";
  document.getElementById("product-stock").value = product?.estoque ?? 1;
  document.getElementById("product-category").value = product?.categoria || "";
  document.getElementById("product-sizes").value =
    Array.isArray(product?.tamanhos) ? product.tamanhos.join(", ") : "";
  const productColors = Array.isArray(product?.cores) ? product.cores : [];

  document.getElementById("color-gold").checked = productColors.includes("Dourado");
  document.getElementById("color-silver").checked = productColors.includes("Prata");
  document.getElementById("product-colors-extra").value = productColors
    .filter(color => color !== "Dourado" && color !== "Prata")
    .join(", ");

  document.getElementById("product-active").checked =
    product ? product.ativo !== false : true;

  if (product) {
    const urls = Array.isArray(product.imagens) && product.imagens.length
      ? product.imagens
      : (product.imagem_url ? [product.imagem_url] : []);

    images = urls.map(url => ({ url }));
  }

  variants = Array.isArray(product?.variantes)
    ? product.variantes.map(v => ({
        tamanho: v.tamanho || "",
        cor: v.cor || "",
        estoque: Number(v.estoque) || 0
      }))
    : [];

  renderVariants();
  renderGalleryEditor();
  fillCategorySuggestions();

  productModal.style.display = "flex";
}

function closeProductForm() {
  variants = [];
  productModal.style.display = "none";
  productForm.reset();
  clearImages();
  renderGalleryEditor();
  editingProductId = null;
}

addProductButton.addEventListener("click", () => openProductForm());

document.getElementById("cancel-product").addEventListener("click", closeProductForm);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && productModal.style.display === "flex") {
    closeProductForm();
  }
});

// ------------------------------------------
// LISTA DE PRODUTOS
// ------------------------------------------
async function loadProducts() {
  productsList.innerHTML = "<p>Carregando produtos...</p>";

  const { data, error } = await supabase
    .from("produtos")
    .select("*")
    .order("criado_em", { ascending: false });

  if (error) {
    console.error("Erro ao carregar produtos:", error);
    productsList.innerHTML =
      "<p>Não foi possível carregar os produtos. Verifique sua conexão.</p>";
    return;
  }

  if (!data || data.length === 0) {
    productsList.innerHTML = `
      <div class="empty-state">
        <span>◇</span>
        <h3>Seu catálogo começará aqui</h3>
        <p>Clique em Adicionar produto para cadastrar sua primeira joia.</p>
      </div>
    `;
    return;
  }

  productsList.innerHTML = "";

  data.forEach(product => {
    const card = document.createElement("article");
    card.className = "product-card";

    if (product.ativo === false) card.classList.add("is-hidden");

    const allMedia = Array.isArray(product.imagens) && product.imagens.length
      ? product.imagens
      : (product.imagem_url ? [product.imagem_url] : []);

    const cover = allMedia.find(url => !isVideoUrl(url)) || null;

    if (cover) {
      const image = document.createElement("img");
      image.src = cover;
      image.alt = product.nome;
      card.appendChild(image);
    }

    if (product.ativo === false) {
      const badge = document.createElement("span");
      badge.className = "product-badge";
      badge.textContent = "OCULTO NA LOJA";
      card.appendChild(badge);
    }

    const info = document.createElement("div");
    info.className = "product-info";

    const name = document.createElement("h3");
    name.textContent = product.nome;

    const description = document.createElement("p");
    description.textContent = product.descricao || "";

    const price = document.createElement("div");
    price.className = "product-price";
    price.textContent = Number(product.preco).toLocaleString(
      "pt-BR",
      { style: "currency", currency: "BRL" }
    );

    const stock = document.createElement("p");
    stock.textContent = `Estoque: ${product.estoque}`;

    info.append(name, description, price, stock);

    if (Array.isArray(product.tamanhos) && product.tamanhos.length) {
      const sizes = document.createElement("p");
      sizes.textContent = `Tamanhos: ${product.tamanhos.join(", ")}`;
      info.appendChild(sizes);
    }

    if (Array.isArray(product.cores) && product.cores.length) {
      const colors = document.createElement("p");
      colors.textContent = `Cores: ${product.cores.join(", ")}`;
      info.appendChild(colors);
    }

    const photos = Array.isArray(product.imagens) ? product.imagens.length : 0;

    if (photos > 1) {
      const gallery = document.createElement("p");
      gallery.textContent = `${photos} fotos na galeria`;
      info.appendChild(gallery);
    }

    const actions = document.createElement("div");
    actions.className = "product-actions";

    const editButton = document.createElement("button");
    editButton.className = "edit-product";
    editButton.textContent = "Editar";
    editButton.addEventListener("click", () => openProductForm(product));

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-product";
    deleteButton.textContent = "Excluir";
    deleteButton.addEventListener("click", () => {
      deleteProduct(product.id, product.nome);
    });

    actions.append(editButton, deleteButton);
    info.appendChild(actions);
    card.appendChild(info);

    productsList.appendChild(card);
  });
}

// ------------------------------------------
// TAMANHOS: "14, 16 , 18" -> ["14","16","18"]
// ------------------------------------------
function parseSizes(text) {
  const sizes = text
    .split(/[,;]/)
    .map(size => size.trim())
    .filter(size => size);

  return [...new Set(sizes)];
}

// ------------------------------------------
// SALVAR PRODUTO
// ------------------------------------------
productForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const saveButton = document.getElementById("save-product-button");

  saveButton.disabled = true;
  saveButton.textContent = "Salvando...";

  try {
    const nome = document.getElementById("product-name").value.trim();
    const descricao = document.getElementById("product-description").value.trim();
    const detalhes = document.getElementById("product-details").value.trim();
    const preco = Number(document.getElementById("product-price").value);
    let estoque = Number(document.getElementById("product-stock").value);
    const categoria = document.getElementById("product-category").value.trim();
    let tamanhos = parseSizes(document.getElementById("product-sizes").value);
    const ativo = document.getElementById("product-active").checked;

    let cores = [...new Set([
      ...(document.getElementById("color-gold").checked ? ["Dourado"] : []),
      ...(document.getElementById("color-silver").checked ? ["Prata"] : []),
      ...parseSizes(document.getElementById("product-colors-extra").value)
    ])];

    // Estoque por tamanho e cor: o total vira a soma das combinações
    const cleanVariants = variants
      .map(v => ({
        tamanho: String(v.tamanho || "").trim(),
        cor: String(v.cor || "").trim(),
        estoque: Math.max(0, parseInt(v.estoque, 10) || 0)
      }))
      .filter(v => v.tamanho || v.cor);

    const seen = new Set();

    for (const v of cleanVariants) {
      const key = `${v.tamanho.toLowerCase()}|${v.cor.toLowerCase()}`;

      if (seen.has(key)) {
        alert(`A combinação "${v.tamanho} ${v.cor}" está repetida. Junte as quantidades em uma linha só.`);
        return;
      }

      seen.add(key);
    }

    if (cleanVariants.length > 0) {
      estoque = cleanVariants.reduce((sum, v) => sum + v.estoque, 0);
      tamanhos = [...new Set(cleanVariants.map(v => v.tamanho).filter(Boolean))];
      cores = [...new Set(cleanVariants.map(v => v.cor).filter(Boolean))];
    }

    if (!nome || !Number.isFinite(preco) || preco < 0 ||
        !Number.isInteger(estoque) || estoque < 0) {
      alert("Confira o nome, o preço e a quantidade em estoque.");
      return;
    }

    // Envia as fotos novas, mantendo a ordem da galeria
    const finalUrls = [];

    for (const item of images) {
      if (!item.file) {
        finalUrls.push(item.url);
        continue;
      }

      const safeName = item.file.name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9._-]/g, "-");

      const filePath =
        `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("produtos")
        .upload(filePath, item.file, {
          upsert: false,
          contentType: item.file.type
        });

      if (uploadError) throw uploadError;

      const { data: publicData } = supabase.storage
        .from("produtos")
        .getPublicUrl(filePath);

      finalUrls.push(publicData.publicUrl);
    }

    const productData = {
      nome,
      descricao,
      detalhes: detalhes || null,
      preco,
      estoque,
      categoria,
      tamanhos,
      cores,
      variantes: cleanVariants,
      imagens: finalUrls,
      imagem_url: finalUrls.find(url => !isVideoUrl(url)) || null,
      ativo
    };

    const result = editingProductId
      ? await supabase.from("produtos").update(productData).eq("id", editingProductId)
      : await supabase.from("produtos").insert([productData]);

    if (result.error) throw result.error;

    alert(editingProductId
      ? "Produto atualizado com sucesso!"
      : "Produto cadastrado com sucesso!"
    );

    closeProductForm();
    await loadProducts();

  } catch (error) {
    console.error("Erro ao salvar produto:", error);
    alert("Não foi possível salvar. Confira as permissões do Supabase e se as colunas 'tamanhos', 'cores' e 'imagens' foram criadas (rode o supabase-parte3.sql de novo).");
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = "Salvar produto";
  }
});

// ------------------------------------------
// EXCLUIR PRODUTO
// ------------------------------------------
async function deleteProduct(id, name) {
  const confirmed = confirm(`Deseja realmente excluir o produto "${name}"?`);

  if (!confirmed) return;

  const { error } = await supabase
    .from("produtos")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Erro ao excluir produto:", error);
    alert("Não foi possível excluir o produto. Verifique as permissões.");
    return;
  }

  alert("Produto excluído com sucesso!");
  await loadProducts();
}

// ------------------------------------------
// CARREGAR AO ABRIR A ÁREA DE PRODUTOS
// ------------------------------------------
document.querySelectorAll(".menu-item").forEach(button => {
  button.addEventListener("click", () => {
    if (button.dataset.page === "produtos") loadProducts();
  });
});

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => {
    if (button.dataset.go === "produtos") loadProducts();
  });
});

renderGalleryEditor();
