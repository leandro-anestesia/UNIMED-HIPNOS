/**
 * O botão de baixar a planilha em Excel realmente baixa.
 *
 * Por que esta suíte existe: o SheetJS deixou de ser importado no topo do
 * arquivo e passou a ser buscado só no toque do botão (`await import("xlsx")`),
 * para não pesar 400 KB em toda abertura do app. Essa troca tem um jeito
 * silencioso de dar errado — o pacote é CommonJS, e se as funções vierem no
 * `default` em vez de soltas no módulo, `XLSX.utils` é `undefined` e o botão
 * morre sem dizer nada. Nenhuma suíte cobria a exportação; agora cobre.
 */
import { abrir, abrirManual, preencher, quantosRegistros } from "./app.mjs";
import { ok, fim } from "../ok.mjs";

const erros = [];
const { browser, p } = await abrir({ aoErrar: (e) => erros.push(e) });

const baixar = () => p.getByRole("button", { name: "Baixar planilha do ano em Excel" });

// ── Um registro, para haver o que exportar ───────────────────────────────
//
// `baixarAno` desiste quando a lista está vazia, então sem registro o botão
// não baixaria nada e a suíte passaria sem ter testado coisa alguma.
await abrirManual(p);
await p.getByRole("button", { name: /Acrescentar procedimento/ }).click();
await p.waitForTimeout(600);
await p.locator('input[placeholder="Código e descrição do procedimento"]').first().fill("COLECISTECTOMIA");
await p.waitForTimeout(700);
await preencher(p, "Paciente", "BETA DE SOUZA");
await preencher(p, "Convênio", "SULAMÉRICA");
await preencher(p, "Anestesiologista que fez o procedimento", "JULIANA CRUZERA");
await p.getByRole("button", { name: /Adicionar ao controle/ }).click();
await p.waitForTimeout(3000);

ok("o registro entrou", (await quantosRegistros(p)) >= 1);

// ── O toque no botão baixa um .xlsx ──────────────────────────────────────
await p.locator("nav button").filter({ hasText: "Procedimentos" }).click();
await p.waitForTimeout(1500);
ok("o botão de baixar está na tela", (await baixar().count()) === 1);

let arquivo = null;
try {
  const espera = p.waitForEvent("download", { timeout: 25000 });
  await baixar().first().click();
  const baixado = await espera;
  arquivo = baixado.suggestedFilename();
} catch (e) {
  arquivo = `NAO BAIXOU: ${String(e).split("\n")[0]}`;
}

ok("baixou um arquivo", /\.xlsx$/.test(arquivo || ""), String(arquivo));
ok("  com o nome do ano", /\d{4}\.xlsx$/.test(arquivo || ""), String(arquivo));

// O jeito silencioso de quebrar: `XLSX.utils` vem `undefined` e o clique
// estoura no console sem mudar nada na tela.
ok("nenhum erro de página", erros.length === 0, erros.join(" | "));

await browser.close();
fim();
