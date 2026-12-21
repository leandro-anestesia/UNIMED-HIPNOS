/**
 * O dinheiro na planilha particular, e os totais do mês.
 *
 * Três coisas presas aqui, porque nenhuma delas pode ser vista pela suíte de
 * navegador (ela não fala com o Google):
 *
 *   1. O Valor sai da planilha como NÚMERO. Em texto, SOMA e SUBTOTAL o
 *      ignoram, e o total do mês daria zero sem nenhum erro avisando.
 *   2. O que a planilha devolve ("R$ 400,00") não é tomado por edição. Sem
 *      isso, todo valor viraria uma "alteração feita na planilha" a cada
 *      sincronização.
 *   3. A fórmula dos totais: onde fica, e o separador do idioma da planilha.
 *
 * Os nomes são inventados.
 */
import { lerLinha, linhaDoRegistro, linhaParaPlanilha, camposDaLinha } from "../../lib/linha.js";
import { totaisDoMes, separadorDeArgumentos } from "../../lib/totais-do-mes.js";
import { ok, fim } from "../ok.mjs";

const registro = (extra) => ({
  id: "id-de-teste-01",
  dataCirurgia: "2026-11-17",
  local: "CONSULTAS HRC",
  atendimento: "",
  paciente: "FULANA DE TAL",
  convenio: "PARTICULAR",
  procedimentos: ["CONSULTA"],
  cirurgiao: "",
  inicio: "",
  termino: "",
  valor: 200,
  anestesista: "LEANDRO MARQUES CORREA",
  recebido: "sim",
  quemRecebeu: "",
  observacao: "",
  ...extra,
});

const campos = camposDaLinha("particular");
const iValor = campos.findIndex((c) => c.key === "valor");

/* ── 1. O Valor sai como número ──────────────────────────────────────────── */

const linha = linhaParaPlanilha(registro({ valor: 4500 }), "particular");
ok("o valor sai como número", typeof linha[iValor] === "number" && linha[iValor] === 4500,
  `${typeof linha[iValor]} ${linha[iValor]}`);

ok("  com centavos também",
  linhaParaPlanilha(registro({ valor: 350.5 }), "particular")[iValor] === 350.5);

// Sem valor combinado é caso normal, e não é "combinou zero": virar 0 faria o
// total mentir sobre uma coisa que ninguém decidiu.
ok("sem valor, a célula fica vazia",
  linhaParaPlanilha(registro({ valor: "" }), "particular")[iValor] === "");
ok("  e o zero digitado continua zero",
  linhaParaPlanilha(registro({ valor: 0 }), "particular")[iValor] === 0);

// O resto da linha não pode ser mexido: só a coluna de dinheiro muda.
const texto = linhaDoRegistro(registro(), "particular");
const paraPlanilha = linhaParaPlanilha(registro(), "particular");
ok("as outras colunas saem idênticas",
  texto.every((c, i) => i === iValor || c === paraPlanilha[i]),
  JSON.stringify(texto.filter((c, i) => i !== iValor && c !== paraPlanilha[i])));

// A planilha da Unimed não tem coluna de dinheiro: nada pode mudar nela.
ok("na planilha da Unimed nada muda",
  JSON.stringify(linhaParaPlanilha(registro({ convenio: "UNIMED" }), "convenio")) ===
    JSON.stringify(linhaDoRegistro(registro({ convenio: "UNIMED" }), "convenio")));

/* ── 2. O que a planilha devolve não é edição ────────────────────────────── */

// A leitura devolve o texto formatado. O formato não tem separador de milhar,
// de propósito: "R$ 4.500,00" e "R$ 4,500.00" se leem ao contrário conforme o
// idioma, e uma leitura trocada GRAVARIA O VALOR ERRADO no registro.
const lida = (entry, celula) => {
  const l = linhaDoRegistro(entry, "particular").slice();
  l[iValor] = celula;
  return lerLinha(entry, l, "particular");
};

for (const [celula, valor] of [
  ["R$ 200,00", 200],
  ["R$ 200.00", 200],
  ["R$ 4500,00", 4500],
  ["R$ 4500.00", 4500],
  ["R$ 350,50", 350.5],
  ["200", 200],
]) {
  const r = lida(registro({ valor }), celula);
  ok(`"${celula}" não é tomado por edição`, r.campos.length === 0, JSON.stringify(r.campos));
}

// E a edição de verdade continua sendo vista.
let editada = lida(registro({ valor: 200 }), "R$ 350,00");
ok("valor trocado na planilha é visto como edição", editada.campos.includes("Valor"),
  JSON.stringify(editada.campos));
ok("  e chega ao registro como número", editada.registro.valor === 350, String(editada.registro.valor));

editada = lida(registro({ valor: 200 }), "R$ 4500,00");
ok("  inclusive de quatro dígitos", editada.registro.valor === 4500, String(editada.registro.valor));

// O que não é número é recusado, em vez de virar zero e apagar o valor.
const lixo = lida(registro({ valor: 200 }), "a combinar");
ok("texto no lugar do valor é recusado", lixo.recusadas.length === 1 && lixo.registro.valor === 200,
  JSON.stringify(lixo.recusadas));

/* ── 3. Os totais do mês ─────────────────────────────────────────────────── */

const pt = totaisDoMes("particular", "pt_BR");
ok("a planilha particular tem totais", pt !== null);
ok("a da Unimed não tem — não há coluna de valor", totaisDoMes("convenio", "pt_BR") === null);
ok("  nem a dos outros convênios", totaisDoMes("outros", "pt_BR") === null);

// Em português o argumento é separado por ponto e vírgula.
ok("o total do filtro é SUBTOTAL(109)", pt.valores[1] === "=SUBTOTAL(109;$K$2:$K)", pt.valores[1]);
ok("o recebido soma só o que está marcado Sim",
  pt.valores[3] === '=SUMIFS($K$2:$K;$M$2:$M;"Sim")', pt.valores[3]);
ok("o que falta é o total menos o recebido",
  pt.valores[5] === "=SUM($K$2:$K)-U1", pt.valores[5]);

// Em inglês, vírgula. Errar isto não dá erro de API: a fórmula só fica quebrada.
const en = totaisDoMes("particular", "en_US");
ok("em inglês os argumentos vão com vírgula", en.valores[1] === "=SUBTOTAL(109,$K$2:$K)", en.valores[1]);
ok("  e o SUMIFS também", en.valores[3] === '=SUMIFS($K$2:$K,$M$2:$M,"Sim")', en.valores[3]);

ok("sem idioma, assume o português", separadorDeArgumentos(undefined) === ";");

// Onde ficam: linha 1, depois da tabela e de uma coluna de folga. A linha 1
// porque o filtro esconde LINHAS, e a de cabeçalho nunca é escondida.
ok("ficam na linha 1", /^R1:W1$/.test(pt.faixa), pt.faixa);
ok("  com uma coluna de folga depois da tabela",
  pt.inicio === campos.length + 1, `${pt.inicio} vs ${campos.length + 1}`);

// As somas começam na linha 2. A linha 1 é a dos próprios totais, e uma faixa
// que a incluísse seria referência circular: a célula inteira daria erro.
const faixas = pt.valores.join(" ").match(/\$[A-Z]\$\d+:\$[A-Z]/g) || [];
ok("toda soma começa na linha 2", faixas.length === 4 && faixas.every((f) => f.includes("$2:")),
  JSON.stringify(faixas));

// Os índices das células de dinheiro, para a formatação.
ok("as três células de dinheiro são as dos números",
  JSON.stringify(pt.colunasDeValor) === JSON.stringify([pt.inicio + 1, pt.inicio + 3, pt.inicio + 5]),
  JSON.stringify(pt.colunasDeValor));

// O que este módulo escreve fica fora do que o app lê de volta: a leitura vai
// de A até a coluna do ID, e os totais começam duas colunas depois.
ok("os totais ficam fora da faixa que a sincronização lê",
  pt.inicio > campos.length, `${pt.inicio} > ${campos.length}`);

fim();
