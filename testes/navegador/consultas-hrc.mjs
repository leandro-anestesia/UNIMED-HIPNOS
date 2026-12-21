/**
 * O que o app pergunta num local de consulta.
 *
 * Em CONSULTAS HRC não se lança cirurgia: lança-se a consulta pré-anestésica
 * que vem antes dela. Não há guia, não há carteira, não há cirurgião e o
 * procedimento é sempre o mesmo — então o formulário fica com data, hora,
 * local, paciente e convênio, e nada mais.
 *
 * O procedimento "CONSULTA" é escrito pelo app porque o servidor recusa
 * registro sem procedimento. Esta suíte confere que ele é mesmo GRAVADO, e não
 * só escondido da tela: um campo que some e não é preenchido vira um 400 na
 * cara de quem lança.
 *
 * As duas metades estão aqui de propósito. A primeira prova que os campos
 * somem no local de consulta; a segunda, que eles CONTINUAM no hospital — sem
 * ela, a suíte passaria igual com os campos sumidos em todo lugar.
 */
import { abrir, abrirManual, escolherLocal, preencher, quantosRegistros } from "./app.mjs";
import { ok, fim } from "../ok.mjs";

const erros = [];
const { browser, p } = await abrir({ aoErrar: (e) => erros.push(e) });

/** Os rótulos dos campos que estão na tela agora. */
const rotulos = () =>
  p.evaluate(() =>
    [...document.querySelectorAll("span, label")]
      .map((e) => (e.textContent || "").trim())
      .filter(Boolean)
  );

/** As opções de cada <select> da tela, por valor. */
const opcoesDosSelects = () =>
  p.evaluate(() =>
    [...document.querySelectorAll("select")].map((s) =>
      [...s.options].map((o) => o.value).filter(Boolean)
    )
  );

/* ═══ 1. O formulário manual em CONSULTAS HRC ════════════════════════════ */

await abrirManual(p, "CONSULTAS HRC");

let vistos = await rotulos();
const tem = (t) => vistos.some((r) => r.startsWith(t));

ok("pede a data do lançamento", tem("Data do lançamento"));
ok("  e a hora", tem("Hora"));
ok("  e o local", tem("Local"));
ok("  e o paciente", tem("Paciente"));
ok("  e o convênio", tem("Convênio"));

// O que é da cirurgia não aparece.
ok("não pede atendimento", !tem("Atendimento"), JSON.stringify(vistos));
ok("não pede nº da guia", !tem("Nº da Guia"));
ok("não pede nº da carteira", !tem("Nº da Carteira"));
ok("não pede cirurgião", !tem("Cirurgião"));
ok("não pede procedimento", !tem("Procedimentos solicitados"));
ok("não pede procedimento complementar", !tem("Procedimento Complementar"));

// Quem fez a consulta continua sendo perguntado: sem isso o registro não tem
// autor, e é por ele que a conferência da Unimed paga.
ok("ainda pergunta quem fez", tem("Anestesiologista que fez o procedimento"));

// O convênio virou lista fechada de três.
const selects = await opcoesDosSelects();
const doConvenio = selects.find((o) => o.includes("UNIMED"));
ok("o convênio é lista fechada de três",
  JSON.stringify(doConvenio) === '["PARTICULAR","UNIMED","OUTROS"]',
  JSON.stringify(doConvenio));

// Lançar, e conferir o que foi GRAVADO.
await preencher(p, "Paciente", "PACIENTE DE TESTE 01");
/* ── O dinheiro da consulta particular ─────────────────────────────────── */

// O <select> do convênio é o que tem UNIMED entre as opções; o outro é o do
// local, cujas opções são os nomes das clínicas.
const iConvenio = selects.findIndex((o) => o.includes("UNIMED"));
const escolherConvenio = async (nome) => {
  await p.locator("select").nth(iConvenio).selectOption(nome);
  await p.waitForTimeout(500);
};

// Com o convênio ainda em branco o registro é da Unimed, e não há o que cobrar
// do paciente: os dois do dinheiro ficam fora.
ok("sem convênio, não pede valor", !tem("Valor"));
ok("  nem recebido", !tem("Recebido"));

// Particular: a consulta tem preço, e esconder isso faria a planilha particular
// receber a consulta sem o valor dela.
await escolherConvenio("PARTICULAR");
vistos = await rotulos();
ok("no particular, o valor aparece", tem("Valor"), JSON.stringify(vistos));
ok("  e o recebido também", tem("Recebido"));

// O preço da consulta é único e combinado pela equipe: ele entra sozinho, para
// ninguém digitá-lo dez vezes numa tarde.
const campoDoValor = p.locator('input[placeholder="0,00"]');
ok("  e já vem com o valor combinado", (await campoDoValor.inputValue()) === "200",
  await campoDoValor.inputValue());

// É padrão, não trava: quem cobrar diferente troca ali mesmo.
await campoDoValor.fill("350");
await p.waitForTimeout(400);
ok("  e dá para trocar por outro", (await campoDoValor.inputValue()) === "350",
  await campoDoValor.inputValue());

// Mas a cobrança por HORA continua fora: consulta não se cobra por hora, e
// estes dois são os únicos do grupo do particular que voltaram.
ok("  e início e término continuam fora", !tem("Início") && !tem("Término"));
ok("  e quem recebeu também", !tem("Quem Recebeu"));

// Voltando para a Unimed, os dois somem de novo — é o mesmo `soParticular` da
// cirurgia que manda, e não uma regra nova só da consulta.
await escolherConvenio("UNIMED");
vistos = await rotulos();
ok("de volta na Unimed, o valor some", !tem("Valor"), JSON.stringify(vistos));
ok("  e o recebido também", !tem("Recebido"));
await preencher(p, "Anestesiologista que fez o procedimento", "LEANDRO MARQUES CORREA");
// O botão de salvar tem nome diferente nos dois apps: "Adicionar ao controle"
// no oficial, "Salvar" no de teste. A suíte é a mesma nos dois.
await p.getByRole("button", { name: /^(Adicionar ao controle|Salvar)$/ }).first().click();
await p.waitForTimeout(3000);

// Se o lançamento for recusado, o motivo aparece no alto do cartão: mostrá-lo
// aqui é o que transforma "não gravou" em "não gravou por isto".
const recusa = await p.evaluate(() => {
  const el = [...document.querySelectorAll("div")].find((d) =>
    /^(Escolha o local|Informe o|Responda se|Houve analgesia)/.test((d.textContent || "").trim())
  );
  return el ? el.textContent.trim().slice(0, 120) : "";
});
ok("a consulta foi gravada", (await quantosRegistros(p)) === 1,
  `${await quantosRegistros(p)} registro(s)${recusa ? ` — recusa: ${recusa}` : ""}`);

const gravados = await p.request.get("/api/entries").then((r) => r.json());
const consulta = gravados[0] || {};
ok("  no local certo", consulta.local === "CONSULTAS HRC", String(consulta.local));
ok("  com o convênio escolhido", consulta.convenio === "UNIMED", String(consulta.convenio));
ok("  e com o procedimento CONSULTA",
  JSON.stringify(consulta.procedimentos) === '["CONSULTA"]',
  JSON.stringify(consulta.procedimentos));
ok("  sem cirurgião", !(consulta.cirurgiao || "").trim(), String(consulta.cirurgiao));

/* ═══ 1b. Uma consulta particular, com o valor gravado ═══════════════════ */

await p.goto("/", { waitUntil: "networkidle" });
await p.waitForTimeout(2000);
await abrirManual(p, "CONSULTAS HRC");

const selects2 = await opcoesDosSelects();
await p.locator("select").nth(selects2.findIndex((o) => o.includes("PARTICULAR"))).selectOption("PARTICULAR");
await p.waitForTimeout(500);
await preencher(p, "Paciente", "PACIENTE DE TESTE 02");

// De propósito NÃO mexe no valor: é assim que se prova que o combinado é o que
// chega ao registro, e não só o que aparece na tela.
ok("o valor combinado está na tela de novo",
  (await p.locator('input[placeholder="0,00"]').inputValue()) === "200",
  await p.locator('input[placeholder="0,00"]').inputValue());

await p.getByRole("button", { name: /^Sim$/ }).first().click();
await p.waitForTimeout(300);
await preencher(p, "Anestesiologista que fez o procedimento", "LEANDRO MARQUES CORREA");
await p.getByRole("button", { name: /^(Adicionar ao controle|Salvar)$/ }).first().click();
await p.waitForTimeout(3000);

const comValor = (await p.request.get("/api/entries").then((r) => r.json())).find(
  (e) => e.paciente === "PACIENTE DE TESTE 02"
);
ok("a consulta particular foi gravada", !!comValor, JSON.stringify(comValor || null));
ok("  com o valor combinado, sem ninguém digitar", comValor && comValor.valor === 200,
  String(comValor && comValor.valor));
ok("  e com o recebido marcado", comValor && comValor.recebido === "sim", String(comValor && comValor.recebido));
ok("  e ainda com o procedimento CONSULTA",
  comValor && JSON.stringify(comValor.procedimentos) === '["CONSULTA"]',
  JSON.stringify(comValor && comValor.procedimentos));

/* ═══ 2. O hospital continua pedindo tudo ════════════════════════════════ */

await p.goto("/", { waitUntil: "networkidle" });
await p.waitForTimeout(2000);
await abrirManual(p, "HOSPITAL RENASCENÇA");
vistos = await rotulos();

ok("no hospital o cirurgião volta", tem("Cirurgião"), JSON.stringify(vistos));
ok("  e o nº da guia também", tem("Nº da Guia"));
ok("  e a lista de procedimentos", tem("Procedimentos solicitados"));

/* ═══ 3. A leitura da agenda de consultas ════════════════════════════════ */

await p.goto("/", { waitUntil: "networkidle" });
await p.waitForTimeout(2000);
await escolherLocal(p, "CONSULTAS HRC");

// A agenda traz a data impressa, e a leitura devolve essa data. É o ponto desta
// parte: a consulta aconteceu no dia dela, não no dia em que a agenda é lida.
const DATA_DA_AGENDA = "2026-11-17";
const registros = [
  { hora: "15:00", paciente: "FULANA DE TAL", convenio: "UNIMED", nGuia: "", cirurgiao: "", procedimentos: ["CONSULTA"] },
  { hora: "16:30", paciente: "BETA DE SOUZA", convenio: "OUTROS", nGuia: "", cirurgiao: "", procedimentos: ["CONSULTA"] },
  { hora: "17:15", paciente: "GAMA DE TAL", convenio: "", nGuia: "", cirurgiao: "", procedimentos: ["CONSULTA"] },
];

await p.route("**/api/extract-mapa", async (rota) => {
  await rota.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ data: DATA_DA_AGENDA, registros }),
  });
});

const pdf = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n",
  "utf8"
);
await p.locator('input[type="file"][accept="application/pdf"]').setInputFiles({
  name: "agenda.pdf",
  mimeType: "application/pdf",
  buffer: pdf,
});
await p.waitForTimeout(3000);

// A folha do HRC é agenda, não mapa cirúrgico: chamá-la de mapa faria quem
// lança achar que mandou o arquivo errado.
ok("o cartão da agenda abriu", (await p.getByText(/Agenda de CONSULTAS HRC/).count()) >= 1);
ok("  e não se chama mapa", (await p.getByText(/Mapa de CONSULTAS HRC/).count()) === 0);

const hoje = new Date().toISOString().slice(0, 10);
const naTela = await p.locator('input[type="date"]').first().inputValue();
ok("a data é a da agenda, não a de hoje", naTela === DATA_DA_AGENDA, `${naTela} (hoje é ${hoje})`);
ok("  e hoje não é essa data, senão a checagem acima não vale nada", hoje !== DATA_DA_AGENDA, hoje);

ok("não há campo de procedimento na linha",
  (await p.locator('input[placeholder="Procedimento"]').count()) === 0,
  String(await p.locator('input[placeholder="Procedimento"]').count()));
ok("não há campo de cirurgião",
  (await p.locator('input[placeholder="Cirurgião"]').count()) === 0,
  String(await p.locator('input[placeholder="Cirurgião"]').count()));
ok("o contador não acusa cirurgião", (await p.getByText(/sem cirurgião/).count()) === 0);
ok("  e acusa o convênio que falta", (await p.getByText(/1 sem convênio/).count()) >= 1);

// A linha que veio sem convênio abre a lista fechada, e não um campo aberto.
const selectsDoMapa = await opcoesDosSelects();
const doMapa = selectsDoMapa.find((o) => o.includes("PARTICULAR"));
ok("a linha sem convênio abre a lista dos três",
  JSON.stringify(doMapa) === '["PARTICULAR","UNIMED","OUTROS"]',
  JSON.stringify(selectsDoMapa));

ok("a linha diz o procedimento que vai ser gravado", (await p.getByText(/CONSULTA/).count()) >= 1);

// Lançar as três e conferir o gravado.
const iSelect = selectsDoMapa.findIndex((o) => o.includes("PARTICULAR"));
await p.locator("select").nth(iSelect).selectOption("PARTICULAR");
await p.waitForTimeout(600);

// Marcar PARTICULAR na agenda põe o valor combinado, igual ao formulário — e a
// linha mostra, porque o que se grava sem aparecer é o que ninguém confere.
ok("a linha marcada como particular mostra o valor",
  (await p.getByText(/R\$ 200/).count()) >= 1,
  String(await p.getByText(/R\$ 200/).count()));
await p.locator('input[placeholder="Anestesiologista"]').fill("LEANDRO MARQUES CORREA");
await p.getByRole("button", { name: /Adicionar 3 registro/ }).click();
await p.waitForTimeout(3500);

const todos = await p.request.get("/api/entries").then((r) => r.json());
const daAgenda = todos.filter(
  (e) => e.dataCirurgia === DATA_DA_AGENDA && /^(15:00|16:30|17:15)$/.test(e.horaLancamento || "")
);
ok("as três consultas foram gravadas", daAgenda.length === 3, String(daAgenda.length));
ok("  todas na data da agenda",
  daAgenda.every((e) => e.dataCirurgia === DATA_DA_AGENDA),
  JSON.stringify(daAgenda.map((e) => e.dataCirurgia)));
ok("  todas com o procedimento CONSULTA",
  daAgenda.every((e) => JSON.stringify(e.procedimentos) === '["CONSULTA"]'),
  JSON.stringify(daAgenda.map((e) => e.procedimentos)));
ok("  e a que estava sem convênio saiu PARTICULAR",
  daAgenda.some((e) => e.convenio === "PARTICULAR"),
  JSON.stringify(daAgenda.map((e) => e.convenio)));

// A particular da agenda foi gravada COM o valor; as outras duas, sem — não há
// o que acertar com o paciente numa consulta de convênio.
const particularDaAgenda = daAgenda.find((e) => e.convenio === "PARTICULAR");
ok("  com o valor combinado", particularDaAgenda && particularDaAgenda.valor === 200,
  String(particularDaAgenda && particularDaAgenda.valor));
ok("  e as de convênio sem valor nenhum",
  daAgenda.filter((e) => e.convenio !== "PARTICULAR").every((e) => e.valor === "" || e.valor == null),
  JSON.stringify(daAgenda.map((e) => [e.convenio, e.valor])));

ok("nenhum erro de página", erros.length === 0, erros.join(" | "));

await browser.close();
fim();
