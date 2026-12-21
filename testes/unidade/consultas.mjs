/**
 * As regras da consulta pré-anestésica.
 *
 * Nos locais de consulta o app pergunta outra coisa: somem guia, carteira,
 * cirurgião, procedimento e a cobrança por tempo, e sobram data, hora, local,
 * paciente e convênio. O procedimento é escrito pelo app, sempre o mesmo,
 * porque o servidor recusa registro sem procedimento — e com razão.
 *
 * Estas checagens prendem as três decisões: quais locais são de consulta, o
 * que a agenda escreveu reduzido aos três convênios, e quais campos levam a
 * marca `soCirurgia`.
 */
import { CAMPOS_DO_REGISTRO } from "../../lib/campos.js";
import {
  comOValorDaConsulta,
  CONVENIOS_DA_CONSULTA,
  convenioDaConsulta,
  linhaDaConsulta,
  PROCEDIMENTO_DA_CONSULTA,
  procedimentoDaConsulta,
  semOsRecadosDaAgenda,
  VALOR_DA_CONSULTA_PARTICULAR,
} from "../../lib/consultas.js";
import { ehRecado } from "../../pages/api/extract-mapa.js";
import { ehLocalDeConsulta, NOMES_DE_LOCAL } from "../../lib/locais.js";
import { faltasDoMapa } from "../../lib/mapa.js";
import { ok, fim } from "../ok.mjs";

/* ── Qual local é de consulta ────────────────────────────────────────────── */

ok("CONSULTAS HRC é local de consulta", ehLocalDeConsulta("CONSULTAS HRC") === true);

// A mesma tolerância de `nomeDoLocal`: o local chega de um registro gravado há
// meses, ou de uma célula da planilha.
ok("  e aceita a grafia torta", ehLocalDeConsulta("consultas hrc") === true);

// Este é o ponto da lista fechada: só um local é de consulta hoje, e qualquer
// outro tem de continuar sendo cirurgia.
const deConsulta = NOMES_DE_LOCAL.filter(ehLocalDeConsulta);
ok("e é o único", deConsulta.length === 1 && deConsulta[0] === "CONSULTAS HRC", deConsulta.join(", "));

ok("hospital não é", ehLocalDeConsulta("HOSPITAL RENASCENÇA") === false);
ok("local em branco não é", ehLocalDeConsulta("") === false);
ok("local inventado não é", ehLocalDeConsulta("CONSULTAS DE OUTRO LUGAR") === false);

/* ── O convênio, reduzido aos três ───────────────────────────────────────── */

ok("são três convênios", JSON.stringify(CONVENIOS_DA_CONSULTA) === '["PARTICULAR","UNIMED","OUTROS"]',
  JSON.stringify(CONVENIOS_DA_CONSULTA));

ok("UNIMED é UNIMED", convenioDaConsulta("UNIMED") === "UNIMED");

// O caso que precisou de decisão: a agenda do HRC repete o convênio nas
// observações, às vezes como "UNIMED (PART)". Esse "(PART)" é anotação da
// clínica e NÃO muda quem paga.
ok('"UNIMED (PART)" continua UNIMED', convenioDaConsulta("UNIMED (PART)") === "UNIMED",
  convenioDaConsulta("UNIMED (PART)"));

ok("PARTICULAR é PARTICULAR", convenioDaConsulta("PARTICULAR") === "PARTICULAR");
ok("  e minúsculo também", convenioDaConsulta("particular") === "PARTICULAR");
ok("OUTROS é OUTROS", convenioDaConsulta("OUTROS") === "OUTROS");

// Qualquer operadora que não seja a Unimed cai em OUTROS: é o que a coluna
// Convênio da agenda já escreve, e é o que a planilha dos outros convênios é.
ok("outra operadora vira OUTROS", convenioDaConsulta("NOTRE DAME INTERMEDICA") === "OUTROS",
  convenioDaConsulta("NOTRE DAME INTERMEDICA"));

// Vazio é omissão, não afirmação: o app abre o campo na linha para ser
// preenchido antes de lançar, e chutar OUTROS aqui tiraria essa chance.
ok("em branco fica em branco", convenioDaConsulta("") === "");
ok("  e nulo também", convenioDaConsulta(null) === "");

/* ── Os recados que a secretaria escreve no nome ─────────────────────────── */

// Os nomes abaixo são inventados. Os RECADOS são os da folha real.

// O código colado no fim, nas três formas que a agenda traz.
ok('tira "EX GUIAOK"', semOsRecadosDaAgenda("FULANA DE TAL EX GUIAOK") === "FULANA DE TAL",
  semOsRecadosDaAgenda("FULANA DE TAL EX GUIAOK"));
ok('  e "EXOKGUIA"', semOsRecadosDaAgenda("BETA DE SOUZA EXOKGUIA") === "BETA DE SOUZA",
  semOsRecadosDaAgenda("BETA DE SOUZA EXOKGUIA"));
ok('  e "EXOKGUIAOK"', semOsRecadosDaAgenda("GAMA DE TAL EXOKGUIAOK") === "GAMA DE TAL",
  semOsRecadosDaAgenda("GAMA DE TAL EXOKGUIAOK"));
ok("  e em minúsculo também", semOsRecadosDaAgenda("GAMA DE TAL exokguiaok") === "GAMA DE TAL",
  semOsRecadosDaAgenda("GAMA DE TAL exokguiaok"));

// O horário entre parênteses, no meio do nome.
ok("tira o horário entre parênteses",
  semOsRecadosDaAgenda("JULIANA CRUZERA (14:00)") === "JULIANA CRUZERA",
  semOsRecadosDaAgenda("JULIANA CRUZERA (14:00)"));
ok("  e os dois recados juntos",
  semOsRecadosDaAgenda("DELTA DE TAL (16:20) EX GUIAOK") === "DELTA DE TAL",
  semOsRecadosDaAgenda("DELTA DE TAL (16:20) EX GUIAOK"));

// Nome limpo não é tocado.
ok("nome sem recado fica igual",
  semOsRecadosDaAgenda("EPSILON DE TAL") === "EPSILON DE TAL",
  semOsRecadosDaAgenda("EPSILON DE TAL"));

// E — o que mais importa — sobrenome de verdade não é comido. Os três começam
// com um dos pedaços, ou o contêm, e nenhum pode ser cortado.
for (const nome of ["IVAN ALEX", "BETA EXPEDITO", "GAMA OKAMOTO", "DELTA GUIANA"]) {
  ok(`  e "${nome}" continua inteiro`, semOsRecadosDaAgenda(nome) === nome, semOsRecadosDaAgenda(nome));
}

// Nome vazio é pior do que nome com recado: some da lista e ninguém procura o
// que não vê.
ok("se o corte levar tudo, devolve o que veio",
  semOsRecadosDaAgenda("EX GUIAOK") === "EX GUIAOK", semOsRecadosDaAgenda("EX GUIAOK"));
ok("  e vazio continua vazio", semOsRecadosDaAgenda("") === "" && semOsRecadosDaAgenda(null) === "");

/* ── O horário no nome fazia a paciente sumir ────────────────────────────── */

// A segunda tranca da leitura joga fora toda linha cujo nome tenha número — é
// assim que ela reconhece recado ("DR FABIO AS 13:00"). Com o horário da
// secretaria colado no nome, a paciente era descartada CALADA: não aparecia na
// lista, e ninguém tinha como notar a falta.
const comHorarioNoNome = "DELTA DE TAL (16:20) EX GUIAOK";
ok("o nome sujo era jogado fora pela tranca", ehRecado({ paciente: comHorarioNoNome }) === true);
ok("  e limpo, a paciente passa",
  ehRecado({ paciente: semOsRecadosDaAgenda(comHorarioNoNome) }) === false,
  semOsRecadosDaAgenda(comHorarioNoNome));

// E a tranca continua fazendo o que ela existe para fazer.
ok("o recado de verdade continua sendo jogado fora",
  ehRecado({ paciente: "DR FABIO AS 13:00" }) === true);
ok("  e o horário vago também", ehRecado({ paciente: "HORARIO VAGO" }) === true);

/* ── A linha pronta que a leitura devolve ────────────────────────────────── */

// Presa inteira aqui porque a suíte de navegador intercepta a rede e fica
// DEPOIS da rota: um erro de montagem passaria por ela sem ser visto. Já
// aconteceu uma vez, com a resposta da guia.
const lida = {
  hora: "15:00",
  paciente: "DELTA DE TAL (16:20) EX GUIAOK",
  convenio: "UNIMED (PART)",
  // A folha pode trazer o que quiser nestes; a consulta não os tem.
  cirurgiao: "JULIANA CRUZERA",
  nGuia: "2728437876",
  procedimentos: ["FACO + LIO OD"],
};
ok("a linha sai limpa e no vocabulário do app",
  JSON.stringify(linhaDaConsulta(lida)) ===
    JSON.stringify({
      hora: "15:00",
      paciente: "DELTA DE TAL",
      convenio: "UNIMED",
      nGuia: "",
      cirurgiao: "",
      procedimentos: ["CONSULTA"],
    }),
  JSON.stringify(linhaDaConsulta(lida)));

// Linha vazia não quebra, e sai com o procedimento mesmo assim.
ok("  e linha vazia não quebra",
  JSON.stringify(linhaDaConsulta()) ===
    JSON.stringify({ hora: "", paciente: "", convenio: "", nGuia: "", cirurgiao: "", procedimentos: ["CONSULTA"] }),
  JSON.stringify(linhaDaConsulta()));

/* ── O procedimento que o app escreve ────────────────────────────────────── */

ok("o procedimento é CONSULTA", PROCEDIMENTO_DA_CONSULTA === "CONSULTA", PROCEDIMENTO_DA_CONSULTA);
ok("  e vem marcado",
  JSON.stringify(procedimentoDaConsulta()) === '[{"descricao":"CONSULTA","incluido":true}]',
  JSON.stringify(procedimentoDaConsulta()));

/* ── O valor combinado da consulta particular ────────────────────────────── */

ok("a consulta particular custa 200", VALOR_DA_CONSULTA_PARTICULAR === 200,
  String(VALOR_DA_CONSULTA_PARTICULAR));

const particular = comOValorDaConsulta({ convenio: "PARTICULAR", valor: "" });
ok("  e o campo nasce com ele", particular.valor === 200, String(particular.valor));

// Só o particular: na consulta da Unimed e na de outros convênios não há o que
// acertar com o paciente, e um valor ali seria número inventado.
ok("a consulta da Unimed não ganha valor",
  comOValorDaConsulta({ convenio: "UNIMED", valor: "" }).valor === "",
  JSON.stringify(comOValorDaConsulta({ convenio: "UNIMED", valor: "" })));
ok("  nem a de outros convênios",
  comOValorDaConsulta({ convenio: "OUTROS", valor: "" }).valor === "",
  String(comOValorDaConsulta({ convenio: "OUTROS", valor: "" }).valor));
ok("  nem a que está sem convênio",
  comOValorDaConsulta({ convenio: "", valor: "" }).valor === "",
  String(comOValorDaConsulta({ convenio: "", valor: "" }).valor));

// É padrão, não trava: valor já escrito é valor que alguém decidiu, e
// sobrescrevê-lo seria apagar a decisão.
ok("valor já escrito não é sobrescrito",
  comOValorDaConsulta({ convenio: "PARTICULAR", valor: 350 }).valor === 350,
  String(comOValorDaConsulta({ convenio: "PARTICULAR", valor: 350 }).valor));

// Inclusive o zero, que é uma decisão: consulta de cortesia.
ok("  nem quando o valor é zero",
  comOValorDaConsulta({ convenio: "PARTICULAR", valor: 0 }).valor === 0,
  String(comOValorDaConsulta({ convenio: "PARTICULAR", valor: 0 }).valor));

// Campo que nunca existiu conta como vazio: é o caso da linha da agenda, que
// não tem campo de valor nenhum até aqui.
ok("linha da agenda, sem campo de valor, ganha o padrão",
  comOValorDaConsulta({ convenio: "PARTICULAR" }).valor === 200,
  String(comOValorDaConsulta({ convenio: "PARTICULAR" }).valor));

// O resto da linha não pode ser mexido.
const linhaDaAgenda = { hora: "17:15", paciente: "GAMA DE TAL", convenio: "PARTICULAR", valor: "" };
ok("  e o resto da linha fica como estava",
  JSON.stringify(comOValorDaConsulta(linhaDaAgenda)) ===
    '{"hora":"17:15","paciente":"GAMA DE TAL","convenio":"PARTICULAR","valor":200}',
  JSON.stringify(comOValorDaConsulta(linhaDaAgenda)));

/* ── Quais campos somem ──────────────────────────────────────────────────── */

// Presa pelo nome, como a lista dos credenciados: acrescentar um campo novo e
// esquecer de decidir se ele é da cirurgia tem de quebrar aqui, e não na tela.
const soCirurgia = CAMPOS_DO_REGISTRO.filter((f) => f.soCirurgia).map((f) => f.key);
ok("somem na consulta",
  JSON.stringify(soCirurgia) ===
    JSON.stringify([
      "atendimento",
      "nGuia",
      "nCarteira",
      "cirurgiao",
      "inicio",
      "termino",
      "quemRecebeu",
    ]),
  JSON.stringify(soCirurgia));

const ficam = CAMPOS_DO_REGISTRO.filter((f) => !f.soCirurgia).map((f) => f.key);
ok("  e ficam local, paciente, convênio, valor e recebido",
  JSON.stringify(ficam) === JSON.stringify(["local", "paciente", "convenio", "valor", "recebido"]),
  JSON.stringify(ficam));

// O valor e o recebido ficam, mas não aparecem sempre: quem os mostra é o
// `soParticular`, o mesmo da cirurgia. Na consulta da Unimed e na OUTROS eles
// continuam fora — não há o que cobrar do paciente ali.
const doParticular = CAMPOS_DO_REGISTRO.filter((f) => !f.soCirurgia && f.soParticular).map((f) => f.key);
ok("  e os dois do dinheiro seguem presos ao particular",
  JSON.stringify(doParticular) === JSON.stringify(["valor", "recebido"]),
  JSON.stringify(doParticular));

// Início e término continuam fora: consulta não se cobra por hora.
const porHora = CAMPOS_DO_REGISTRO.filter((f) => f.hora).map((f) => f.key);
ok("  e a cobrança por hora continua só na cirurgia",
  porHora.every((k) => soCirurgia.includes(k)),
  JSON.stringify(porHora));

/* ── O contador do mapa, sem cirurgião ───────────────────────────────────── */

const linhas = [
  { incluido: true, paciente: "FULANA DE TAL", cirurgiao: "", convenio: "UNIMED" },
  { incluido: true, paciente: "BETA DE SOUZA", cirurgiao: "", convenio: "" },
];

// Na agenda de consultas não se pergunta cirurgião, e portanto ele não falta:
// contar "2 sem cirurgião" mandaria a pessoa procurar o que não existe.
const naConsulta = faltasDoMapa(linhas, { comCirurgiao: false });
ok("não acusa cirurgião na consulta", naConsulta.cirurgiao === 0, String(naConsulta.cirurgiao));
ok("  mas acusa o convênio", naConsulta.convenio === 1, String(naConsulta.convenio));

// E no mapa cirúrgico continua contando, que é o padrão.
ok("no mapa cirúrgico continua contando", faltasDoMapa(linhas).cirurgiao === 2,
  String(faltasDoMapa(linhas).cirurgiao));

fim();
