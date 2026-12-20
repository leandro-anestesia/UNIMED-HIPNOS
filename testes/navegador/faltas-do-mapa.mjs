/**
 * O que a folha não trouxe abre um campo na própria linha.
 *
 * O mapa é lançado em lote, e é o único momento em que a folha está na mão de
 * quem lança. O que passar daqui vazio só aparece na conferência, dias depois.
 *
 * Houve aqui um preenchimento em lote — um campo no alto e um botão "usar nos
 * N". Saiu por decisão de quem usa o app, e a razão vale ficar escrita: um
 * toque distraído atribuiria cirurgia a quem não operou, e cirurgião ERRADO
 * não cai em cesta nenhuma, porque parece completo. Cirurgião em branco cai na
 * cesta "Sem cirurgião" e alguém vai lá. Digitar um por um dá mais trabalho e
 * é o trabalho certo.
 *
 * Por isso esta suíte confere as duas metades: que o campo abre em quem veio
 * sem, e que NÃO abre em quem a folha já trouxe — abrir ali seria convidar a
 * sobrescrever o que estava escrito no papel.
 */
import { abrir, escolherLocal } from "./app.mjs";
import { ok, fim } from "../ok.mjs";

const erros = [];
const { browser, p } = await abrir({ aoErrar: (e) => erros.push(e) });
await escolherLocal(p, "OFTALMO NOVA CAMPINAS");

const registros = [
  { hora: "08:00", paciente: "FULANA DE TAL", convenio: "UNIMED", nGuia: "", cirurgiao: "IVAN DE TAL", procedimentos: ["FACO + LIO OD"] },
  { hora: "08:30", paciente: "BETA DE SOUZA", convenio: "UNIMED", nGuia: "", cirurgiao: "", procedimentos: ["FACO + LIO OE"] },
  { hora: "09:00", paciente: "GAMA DE TAL", convenio: "", nGuia: "", cirurgiao: "", procedimentos: ["FACO + LIO OD"] },
  { hora: "09:30", paciente: "DELTA DE TAL", convenio: "UNIMED", nGuia: "", cirurgiao: "JULIANA CRUZERA", procedimentos: ["FACO + LIO OE"] },
];

await p.route("**/api/extract-mapa", async (rota) => {
  await rota.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ registros }) });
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

const campos = (nome) => p.locator(`input[placeholder="${nome}"]`);

// ── O contador ───────────────────────────────────────────────────────────
ok("o cartão do mapa abriu", (await p.getByText(/Mapa de OFTALMO NOVA CAMPINAS/).count()) >= 1);
ok("conta quem está sem cirurgião", (await p.getByText(/2 sem cirurgião/).count()) >= 1);
ok("  e quem está sem convênio", (await p.getByText(/1 sem convênio/).count()) >= 1);

// ── Os campos abrem só em quem veio sem ──────────────────────────────────
ok("abre um campo de cirurgião por linha que veio sem", (await campos("Cirurgião").count()) === 2, String(await campos("Cirurgião").count()));
ok("  e um de convênio", (await campos("Convênio").count()) === 1, String(await campos("Convênio").count()));

// A outra metade: não abre em quem a folha trouxe. Se abrisse nas quatro
// linhas, a contagem acima seria 4 e 4 — e alguém poderia sobrescrever o que
// estava escrito no papel.
ok("  não abre nas linhas que a folha trouxe completas", (await campos("Cirurgião").count()) < registros.length);

// E não existe mais jeito de preencher todos de uma vez.
ok("não há botão de preencher em lote", (await p.getByRole("button", { name: /Usar nos/ }).count()) === 0);

// ── Digitar na linha funciona, e o contador cai ──────────────────────────
await campos("Cirurgião").first().fill("JULIANA CRUZERA");
await p.waitForTimeout(600);
ok("digitado um, o contador cai para 1", (await p.getByText(/1 sem cirurgião/).count()) >= 1);
ok("  e o campo continua na tela para terminar de digitar", (await campos("Cirurgião").count()) === 2);

await campos("Cirurgião").nth(1).fill("JULIANA CRUZERA");
await p.waitForTimeout(600);
ok("digitados os dois, o aviso de cirurgião some", (await p.getByText(/sem cirurgião/).count()) === 0);
ok("  e o de convênio continua", (await p.getByText(/1 sem convênio/).count()) >= 1);

await campos("Convênio").first().fill("SULAMÉRICA");
await p.waitForTimeout(600);
ok("preenchido tudo, o aviso some por inteiro", (await p.getByText(/sem convênio|sem cirurgião/).count()) === 0);

// O que foi digitado tem de estar na linha, e não só na caixa.
const resumos = await p.evaluate(() =>
  [...document.querySelectorAll('input[type="checkbox"]')].map((c) => {
    const caixa = c.closest("div");
    const linha = caixa && caixa.parentElement;
    return ((linha && linha.textContent) || "").trim();
  })
);
ok("IVAN, que veio da folha, continua intocado", resumos[0].includes("IVAN DE TAL"), resumos[0]);
ok("  e as linhas que estavam sem agora têm cirurgião", resumos.every((t) => t.includes("Dr(a).")), JSON.stringify(resumos));

ok("nenhum erro de página", erros.length === 0, erros.join(" | "));

await browser.close();
fim();
