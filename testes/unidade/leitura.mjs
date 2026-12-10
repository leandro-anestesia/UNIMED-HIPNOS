/**
 * O reconhecimento de mapa na foto da guia.
 *
 * O erro que isto impede é o silencioso: um mapa com vinte pacientes lido pela
 * instrução da guia voltava como UM paciente e os outros dezenove sumiam. Aqui
 * se fixa quando a resposta é "isto é mapa" — e, mais importante, quando NÃO é:
 * um falso positivo manda uma guia boa para a leitura de mapa e o lançamento
 * vira uma linha torta.
 */
import { ehMapaNaFoto, camposDaGuia, respostaDaLeitura } from "../../lib/leitura.js";
import { semOsIgnorados } from "../../lib/procedimentos.js";
import { nomeDoConvenio } from "../../lib/convenios.js";
import { semTratamento } from "../../lib/texto.js";
import { ok, fim } from "../ok.mjs";

const ajudantes = { semOsIgnorados, nomeDoConvenio, semTratamento };

// ── É mapa ───────────────────────────────────────────────────────────────
ok("a resposta combinada é mapa", ehMapaNaFoto({ tipo: "mapa" }) === true);
ok("  em caixa alta também", ehMapaNaFoto({ tipo: "MAPA" }) === true);
ok("  com acento ou espaço também", ehMapaNaFoto({ tipo: " Mapa " }) === true);

// Cinto de segurança: o modelo leu o mapa inteiro em vez de parar. Reenviar
// continua certo — estas linhas vieram da instrução errada.
ok(
  "linhas de mapa sem o tipo ainda são mapa",
  ehMapaNaFoto({ registros: [{ paciente: "FULANA DE TAL" }] }) === true
);
ok("  inclusive lista vazia de registros", ehMapaNaFoto({ registros: [] }) === true);

// ── NÃO é mapa ───────────────────────────────────────────────────────────
//
// Esta metade é a que protege a leitura comum. Um falso positivo aqui manda
// toda guia boa para o caminho errado.
const guiaNormal = {
  atendimento: "12345",
  paciente: "BETA DE SOUZA",
  convenio: "UNIMED",
  nGuia: "1234567897",
  nCarteira: "00027614700001013",
  cirurgiao: "JULIANA CRUZERA",
  procedimentos: ["31309127 - PARTO (VIA VAGINAL)"],
};
ok("uma guia lida não é mapa", ehMapaNaFoto(guiaNormal) === false);
ok("  uma etiqueta, com poucos campos, não é mapa", ehMapaNaFoto({ paciente: "GAMA DE TAL", convenio: "UNIMED" }) === false);
ok("  resposta vazia não é mapa", ehMapaNaFoto({}) === false);
ok("  tipo dizendo outra coisa não é mapa", ehMapaNaFoto({ tipo: "guia", ...guiaNormal }) === false);
ok("  tipo 'etiqueta' não é mapa", ehMapaNaFoto({ tipo: "etiqueta" }) === false);

// Nenhuma dessas formas pode derrubar a função nem virar "mapa" por acidente.
for (const torto of [null, undefined, "mapa", 0, 42, [], [{ tipo: "mapa" }], true]) {
  ok(`${JSON.stringify(torto)} não é mapa`, ehMapaNaFoto(torto) === false);
}

// Um paciente que por azar se chamasse "mapa" não pode disparar o reenvio: o
// gatilho é a chave `tipo`, não o conteúdo dos campos.
ok(
  "paciente com a palavra mapa não dispara",
  ehMapaNaFoto({ paciente: "MAPA DE TAL", convenio: "UNIMED" }) === false
);

// ── As chaves de controle não viram campo do registro ────────────────────
const comControle = { tipo: "guia", data: "2026-12-10", registros: [], ...guiaNormal };
const campos = camposDaGuia(comControle);
for (const chave of ["tipo", "data", "registros"]) {
  ok(`"${chave}" fica fora dos campos`, !(chave in campos));
}
ok("  e os campos de verdade continuam todos", Object.keys(campos).length === Object.keys(guiaNormal).length, Object.keys(campos).join(","));
ok("  com os valores intactos", campos.paciente === "BETA DE SOUZA" && campos.nGuia === "1234567897");
ok("  resposta vazia não quebra", JSON.stringify(camposDaGuia(null)) === "{}");

// ── O veredito atravessa a rota ──────────────────────────────────────────
//
// Esta é a parte que faltava, e é por onde o defeito passou: a rota montava a
// resposta campo a campo, com as sete chaves do paciente, e o `{"tipo":"mapa"}`
// morria ali. O modelo reconhecia o mapa, a rota descartava o reconhecimento, e
// o app recebia uma guia VAZIA — que na tela vira um formulário em branco.
//
// A suíte de navegador não pegava: o dublê do Playwright intercepta a rede, e
// fica depois deste ponto.
const vindoDoMapa = respostaDaLeitura({ tipo: "mapa" }, ajudantes);
ok("o veredito de mapa sobrevive à rota", vindoDoMapa.tipo === "mapa", JSON.stringify(vindoDoMapa));
ok("  e o app reconhece o que a rota devolveu", ehMapaNaFoto(vindoDoMapa) === true);
ok("  sem campo de paciente junto", !("paciente" in vindoDoMapa), JSON.stringify(vindoDoMapa));

// Nem mesmo quando o modelo manda campos junto do veredito: nada do que ele
// escreveu pode atravessar, porque é isso que impede chave inventada de entrar
// num registro de paciente.
const mapaComLixo = respostaDaLeitura(
  { tipo: "mapa", paciente: "FULANA DE TAL", inventado: "x", registros: [{}] },
  ajudantes
);
ok("  e nada mais do modelo atravessa", JSON.stringify(mapaComLixo) === '{"tipo":"mapa"}', JSON.stringify(mapaComLixo));

// E a guia normal continua saindo com as sete chaves de sempre, tratadas.
const guiaPelaRota = respostaDaLeitura(
  {
    atendimento: "  12345 ",
    paciente: "BETA DE SOUZA",
    convenio: "0110 - UNIMED CAMPINAS",
    nGuia: "123456789",
    nCarteira: "00027614700001013",
    cirurgiao: "DR. JULIANA CRUZERA",
    procedimentos: ["31602339 - BLOQUEIO ANESTESICO DE PLEXO"],
    inventado: "nao pode passar",
  },
  ajudantes
);
ok("guia pela rota não vira mapa", ehMapaNaFoto(guiaPelaRota) === false);
ok("  com as sete chaves, e só elas", Object.keys(guiaPelaRota).length === 7, Object.keys(guiaPelaRota).join(","));
ok("  chave inventada pelo modelo não entra", !("inventado" in guiaPelaRota));
ok("  o atendimento vem aparado", guiaPelaRota.atendimento === "12345", JSON.stringify(guiaPelaRota.atendimento));
ok("  o convênio vem pelo nome curto", guiaPelaRota.convenio === "UNIMED", guiaPelaRota.convenio);
ok("  o cirurgião vem sem o DR.", guiaPelaRota.cirurgiao === "JULIANA CRUZERA", guiaPelaRota.cirurgiao);

fim();
