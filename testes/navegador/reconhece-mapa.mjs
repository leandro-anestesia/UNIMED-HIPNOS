/**
 * A foto do mapa, tirada pelo botão da guia, vai sozinha para a leitura certa.
 *
 * O defeito que isto fixa: a tela tinha um botão para guia e outro para mapa, e
 * o botão da guia era o maior da tela. Quem fotografasse o mapa por ele não
 * recebia erro — recebia UM paciente, montado da primeira linha de uma folha
 * com vinte, e os outros dezenove desapareciam calados.
 *
 * A chamada ao modelo é DUBLADA aqui. O que esta suíte prova é a mecânica: que
 * a resposta "é mapa" faz o app reenviar o mesmo arquivo para a leitura de mapa
 * e abrir o cartão do mapa, e que uma guia normal continua indo para a
 * conferência de um paciente. A PONTARIA do reconhecimento — se o modelo de
 * verdade reconhece um mapa de verdade — não se prova aqui: isso é no celular,
 * com mapa e guia na mão.
 */
import { abrir, escolherLocal } from "./app.mjs";
import { respostaDaLeitura } from "../../lib/leitura.js";
import { semOsIgnorados } from "../../lib/procedimentos.js";
import { nomeDoConvenio } from "../../lib/convenios.js";
import { semTratamento } from "../../lib/texto.js";
import { ok, fim } from "../ok.mjs";

/**
 * O dublê responde o que a ROTA DE VERDADE responderia.
 *
 * Isto não é capricho. O dublê intercepta a rede, então ele fica DEPOIS da
 * rota — e foi exatamente aí que o primeiro defeito passou: a rota montava a
 * resposta campo a campo, o `{"tipo":"mapa"}` morria nela, e esta suíte
 * continuava verde porque dublava a resposta certa à mão. Passando pela mesma
 * função que a rota usa, o dublê não pode mais discordar dela.
 */
const comoARota = (parsed) => respostaDaLeitura(parsed, { semOsIgnorados, nomeDoConvenio, semTratamento });

const erros = [];
const { browser, p } = await abrir({ aoErrar: (e) => erros.push(e) });
await escolherLocal(p, "OFTALMO NOVA CAMPINAS");

// Um PNG 1x1 válido: `fileToResizedBase64` desenha a imagem num canvas antes de
// subir, então não serve um arquivo qualquer com nome de foto.
const foto = {
  name: "mapa.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64"
  ),
};

/** O input da câmera é o que tem `capture` — é o botão grande. */
const daCamera = () => p.locator('input[type="file"][capture]');

// ── 1. A tela não pede mais que ninguém classifique ──────────────────────
ok("o botão grande não promete só guia", (await p.getByText("Fotografar", { exact: true }).count()) === 1);
ok("  e não existe mais botão 'Mapa cirúrgico'", (await p.getByText("Mapa cirúrgico", { exact: true }).count()) === 0);
ok("  o caminho do arquivo pronto é o PDF", (await p.getByText("Mapa em PDF", { exact: true }).count()) === 1);

const aceita = await p.evaluate(() =>
  [...document.querySelectorAll('input[type="file"]')].map((i) => i.getAttribute("accept"))
);
// Com imagem na lista, o iPhone abre a folha de opções em vez de ir direto aos
// arquivos — e imagem já tem dois caminhos próprios.
ok(
  "o seletor de PDF abre só PDF",
  aceita.includes("application/pdf"),
  JSON.stringify(aceita)
);

// ── 2. Resposta "é mapa" → reenvia e abre o cartão do mapa ───────────────
let pediuGuia = 0;
let pediuMapa = null;
await p.route("**/api/extract", async (rota) => {
  pediuGuia++;
  await rota.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(comoARota({ tipo: "mapa" })),
  });
});
await p.route("**/api/extract-mapa", async (rota) => {
  pediuMapa = JSON.parse(rota.request().postData() || "{}");
  // Uma pausa para dar tempo de ver o recado da tela de espera.
  await new Promise((r) => setTimeout(r, 1200));
  await rota.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      registros: [
        { hora: "08:00", paciente: "FULANA DE TAL", convenio: "UNIMED", nGuia: "", cirurgiao: "JULIANA CRUZERA", procedimentos: ["FACO + LIO OD"] },
        { hora: "08:30", paciente: "BETA DE SOUZA", convenio: "PARTICULAR", nGuia: "", cirurgiao: "JULIANA CRUZERA", procedimentos: ["FACO + LIO OE"] },
      ],
    }),
  });
});

await daCamera().setInputFiles(foto);
await p.waitForTimeout(700);

ok("a foto foi primeiro para a leitura de guia", pediuGuia === 1, String(pediuGuia));
ok(
  "  e a tela diz por que mudou de leitura",
  (await p.getByText(/É um mapa cirúrgico\. Lendo o mapa…/).count()) === 1
);

await p.waitForTimeout(3500);

ok("o mesmo arquivo foi reenviado para a leitura de mapa", pediuMapa !== null);
ok("  com o local, que a leitura de mapa precisa", pediuMapa && pediuMapa.local === "OFTALMO NOVA CAMPINAS", String(pediuMapa && pediuMapa.local));
ok("  e sem pedir foto nova", pediuGuia === 1, String(pediuGuia));

ok("o cartão do mapa abriu", (await p.getByText(/Mapa de OFTALMO NOVA CAMPINAS/).count()) >= 1);
// No cartão do mapa o nome mora DENTRO de um <input>, para poder ser
// corrigido antes de lançar — então não é `getByText` que o acha.
const nomesNoCartao = await p.evaluate(() =>
  [...document.querySelectorAll('input[type="text"]')].map((i) => i.value)
);
ok(
  "  com os dois pacientes",
  nomesNoCartao.includes("FULANA DE TAL") && nomesNoCartao.includes("BETA DE SOUZA"),
  JSON.stringify(nomesNoCartao)
);

// ── 3. Guia normal continua indo para a conferência de um paciente ───────
//
// Esta metade é a que protege o caminho comum: um falso positivo mandaria toda
// guia boa para o cartão do mapa.
await p.reload({ waitUntil: "networkidle" });
await p.waitForTimeout(2200);
await escolherLocal(p, "HOSPITAL RENASCENÇA");

await p.unroute("**/api/extract");
let pediuMapaDeNovo = false;
await p.route("**/api/extract-mapa", async (rota) => {
  pediuMapaDeNovo = true;
  await rota.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ registros: [] }) });
});
await p.route("**/api/extract", async (rota) => {
  await rota.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(
      comoARota({
        atendimento: "12345",
        paciente: "GAMA DE TAL",
        convenio: "SULAMÉRICA",
        nGuia: "",
        nCarteira: "",
        cirurgiao: "JULIANA CRUZERA",
        procedimentos: ["31602339 - BLOQUEIO ANESTESICO DE PLEXO"],
      })
    ),
  });
});

await daCamera().setInputFiles({ ...foto, name: "guia.png" });
await p.waitForTimeout(3500);

ok("guia lida NÃO vai para a leitura de mapa", !pediuMapaDeNovo);
ok("  e cai na conferência de um paciente", (await p.getByText(/Confira os dados lidos/).count()) >= 1);
ok("  com o paciente que foi lido", (await p.locator('input[value="GAMA DE TAL"]').count()) >= 1);

ok("nenhum erro de página", erros.length === 0, erros.join(" | "));

await browser.close();
fim();
