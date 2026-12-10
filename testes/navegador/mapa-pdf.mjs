/**
 * O caminho do PDF: o seletor abre só arquivos, o PDF sobe inteiro, e o erro
 * chega à tela.
 *
 * Foto não entra mais por aqui — a câmera e a galeria reconhecem o mapa
 * sozinhas. Este botão existe para o que a câmera não consegue produzir.
 *
 * A chamada à Anthropic é interceptada: o que importa aqui é o que o app
 * MANDA, e não gastar leitura de verdade no modelo.
 */
import { abrir, escolherLocal } from "./app.mjs";
import { ok, fim } from "../ok.mjs";

const { browser, p } = await abrir({ aoErrar: (e) => ok("erro de página", false, e) });
await escolherLocal(p, "OFTALMO NOVA CAMPINAS"); // um local de mapa

// ── 1. O seletor abre PDF, e continua abrindo foto ───────────────────────
const aceita = await p.evaluate(() =>
  [...document.querySelectorAll('input[type="file"]')].map((i) => i.getAttribute("accept"))
);
ok("o seletor do mapa aceita PDF", aceita.includes("application/pdf"), JSON.stringify(aceita));
// E SÓ PDF, de propósito: com imagem na lista o iPhone abre a folha de opções
// em vez de ir direto aos arquivos. Foto já tem dois caminhos próprios — a
// câmera e a galeria —, e os dois reconhecem o mapa sozinhos.
ok(
  "  e só PDF, para o iPhone ir direto aos arquivos",
  !aceita.some((a) => (a || "").includes("application/pdf") && a.includes("image/")),
  JSON.stringify(aceita)
);

// Um PDF de uma página, mínimo e válido. Nada de paciente: inventado aqui.
const pdf = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n",
  "utf8"
);
const entrada = p.locator('input[type="file"]').last();

// ── 2. O PDF chega ao servidor como PDF, não como JPEG ───────────────────
let enviado = null;
await p.route("**/api/extract-mapa", async (rota) => {
  enviado = JSON.parse(rota.request().postData() || "{}");
  await rota.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ registros: [] }) });
});
await entrada.setInputFiles({ name: "agenda.pdf", mimeType: "application/pdf", buffer: pdf });
await p.waitForTimeout(2500);
ok("o PDF chega ao servidor", enviado !== null);
ok("  declarado como application/pdf", enviado && enviado.mediaType === "application/pdf", String(enviado && enviado.mediaType));
ok("  e com os bytes do PDF, não de um JPEG",
  enviado && Buffer.from(enviado.imageBase64, "base64").slice(0, 5).toString() === "%PDF-");
ok("  e sem quebra de linha no base64", enviado && !/[\r\n]/.test(enviado.imageBase64));

// ── 3. PDF grande demais nem sai do aparelho ─────────────────────────────
await p.unroute("**/api/extract-mapa");
let bateu = false;
await p.route("**/api/extract-mapa", async (rota) => {
  bateu = true;
  await rota.fulfill({ status: 200, contentType: "application/json", body: "{}" });
});
await entrada.setInputFiles({
  name: "escaneado.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.concat([pdf, Buffer.alloc(4 * 1024 * 1024, 0x20)]),
});
await p.waitForTimeout(1500);
ok("PDF grande demais nem sai do aparelho", !bateu);
ok("  e a tela diz o limite e o que fazer", (await p.getByText(/limite é 3 MB/).count()) >= 1);

// ── 4. O portão do servidor ──────────────────────────────────────────────
//
// O servidor de teste roda com uma chave de mentira DE PROPÓSITO. Sem chave
// nenhuma ele reclama da chave ANTES de olhar o tipo, e as duas conferências
// abaixo passariam sem testar nada — inclusive a do PDF, que passaria até
// para um zip.
{
  const chamar = (mediaType) =>
    p.request
      .post("/api/extract-mapa", { data: { imageBase64: "QQ==", mediaType, local: "OFTALMO NOVA CAMPINAS" } })
      .then(async (r) => ({ status: r.status(), corpo: await r.json().catch(() => ({})) }));

  const zip = await chamar("application/zip");
  ok("tipo fora da lista é recusado", zip.status === 400, `${zip.status} ${JSON.stringify(zip.corpo)}`);
  ok("  e o recado diz qual tipo era", /application\/zip/.test(zip.corpo.error || ""), String(zip.corpo.error));

  const comoPdf = await chamar("application/pdf");
  ok("o PDF passa da checagem de tipo",
    !(comoPdf.status === 400 && /não suportado/.test(comoPdf.corpo.error || "")),
    `${comoPdf.status} ${JSON.stringify(comoPdf.corpo)}`);
}

// ── 5. Um erro do servidor chega à TELA, com o motivo ────────────────────
// Foi aqui que a primeira tentativa de verdade morreu: a leitura falhava e o
// app mostrava um recado que servia para três causas e não dizia nenhuma.
await p.unroute("**/api/extract-mapa");
await p.route("**/api/extract-mapa", async (rota) =>
  rota.fulfill({
    status: 502,
    contentType: "application/json",
    body: JSON.stringify({ error: "A leitura passou do limite de tamanho da resposta antes de escrever o resultado. Se o mapa tiver muitas páginas, leia metade de cada vez." }),
  })
);
await entrada.setInputFiles({ name: "agenda.pdf", mimeType: "application/pdf", buffer: pdf });
await p.waitForTimeout(2500);
ok("o motivo do servidor aparece na tela", (await p.getByText(/limite de tamanho da resposta/).count()) >= 1);
ok("  e diz o que fazer", (await p.getByText(/leia metade de cada vez/).count()) >= 1);

await browser.close();
fim();
