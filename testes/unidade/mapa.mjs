/**
 * O contador de faltas do mapa.
 *
 * Ele diz, no alto do cartão, quantas linhas MARCADAS estão sem cirurgião e
 * sem convênio. Quem preenche é a pessoa, linha a linha, no campo que abre na
 * própria linha — houve aqui um preenchimento em lote e ele saiu de propósito,
 * porque um toque distraído atribuiria cirurgia a quem não operou.
 *
 * O contador conta campo VAZIO, e não a marca posta na leitura: é o que faz
 * ele cair sozinho conforme a pessoa digita.
 */
import { faltasDoMapa } from "../../lib/mapa.js";
import { ok, fim } from "../ok.mjs";

const linha = (extra) => ({ incluido: true, paciente: "", cirurgiao: "", convenio: "", ...extra });

const mapa = [
  linha({ paciente: "FULANA DE TAL", cirurgiao: "JULIANA CRUZERA", convenio: "UNIMED" }),
  linha({ paciente: "BETA DE SOUZA", cirurgiao: "", convenio: "UNIMED" }),
  linha({ paciente: "GAMA DE TAL", cirurgiao: "", convenio: "" }),
];

let f = faltasDoMapa(mapa);
ok("conta quem está sem cirurgião", f.cirurgiao === 2, String(f.cirurgiao));
ok("  e quem está sem convênio", f.convenio === 1, String(f.convenio));

// Linha desmarcada não vai ser gravada: acusar falta nela manda a pessoa
// procurar o que não importa.
f = faltasDoMapa([...mapa, linha({ paciente: "DELTA DE TAL", incluido: false })]);
ok("linha desmarcada não conta", f.cirurgiao === 2 && f.convenio === 1, JSON.stringify(f));

// Conforme a pessoa digita, o contador tem de cair — é por isso que ele olha o
// campo e não a marca que a leitura pôs na linha.
const umPreenchido = mapa.map((l, i) => (i === 1 ? { ...l, cirurgiao: "IVAN DE TAL" } : l));
ok("cai conforme preenchem", faltasDoMapa(umPreenchido).cirurgiao === 1, String(faltasDoMapa(umPreenchido).cirurgiao));

const tudoPreenchido = mapa.map((l) => ({ ...l, cirurgiao: "IVAN DE TAL", convenio: "UNIMED" }));
ok("  e zera quando não falta mais nada",
  JSON.stringify(faltasDoMapa(tudoPreenchido)) === '{"cirurgiao":0,"convenio":0}',
  JSON.stringify(faltasDoMapa(tudoPreenchido)));

ok("espaço em branco conta como falta", faltasDoMapa([linha({ cirurgiao: "   " })]).cirurgiao === 1);
ok("lista vazia não quebra", JSON.stringify(faltasDoMapa([])) === '{"cirurgiao":0,"convenio":0}');
ok("  nulo não quebra", JSON.stringify(faltasDoMapa(null)) === '{"cirurgiao":0,"convenio":0}');
ok("  linha nula no meio não quebra", faltasDoMapa([null, linha({})]).cirurgiao === 1);

fim();
