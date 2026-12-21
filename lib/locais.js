import { normalizarTexto } from "./texto";

/**
 * Onde a equipe opera.
 *
 * Lista fechada: não há "outro local" nem texto livre. Antes o campo aprendia
 * sozinho, como o convênio, e a lista virava depósito de grafias — "VERMAIS",
 * "VER MAIS", "Vermais" — que depois não casavam com nada. Os nomes escritos
 * uma vez resolvem isso, e a lista cabe numa tela.
 *
 * O local **não decide mais para qual planilha o registro vai**. Isso agora é
 * só do convênio (`lib/modelos.js`): a conta é acertada com a Unimed, com as
 * outras operadoras ou com o paciente, e onde a cirurgia aconteceu é informação,
 * não roteamento. Antes três clínicas tinham arquivo próprio, e a regra não
 * cabia numa frase.
 *
 * `leitura` registra qual caminho faz sentido em cada local: `"mapa"` onde a
 * folha do dia traz todos os pacientes de uma vez, `"foto"` onde se fotografa
 * uma guia ou etiqueta por paciente. **Hoje nada lê este campo** — a tela
 * inicial oferece os dois botões em qualquer local. Fica como anotação do que
 * se sabe de cada lugar, e não como regra que o app aplica.
 *
 * `consulta` marca o local onde o que se lança não é cirurgia, e sim consulta
 * pré-anestésica. Este o app LÊ, e muda o que ele pergunta: uma consulta não
 * tem guia, carteira, cirurgião nem procedimento, e perguntar essas coisas é
 * encher a tela de campo que fica em branco. O procedimento é sempre o mesmo e
 * quem o escreve é o app (`lib/consultas.js`).
 */
export const LOCAIS = [
  { nome: "HOSPITAL RENASCENÇA", leitura: "foto" },
  { nome: "HOSPITAL SÃO LUIZ", leitura: "foto" },
  { nome: "HOSPITAL SAMARITANO SB", leitura: "foto" },
  { nome: "OFTALMO VERMAIS", leitura: "mapa" },
  { nome: "OFTALMO NOVA CAMPINAS", leitura: "mapa" },
  { nome: "OFTALMO CAMBUI", leitura: "mapa" },
  { nome: "OFTALMO CENTRAL DA VISAO", leitura: "mapa" },
  { nome: "OFTALMO VISION", leitura: "mapa" },
  { nome: "BAIRRAL", leitura: "foto" },
  { nome: "SPAZIO ESTETICA E LASER", leitura: "foto" },
  { nome: "DIMEN", leitura: "foto" },
  { nome: "CONSULTAS HRC", leitura: "mapa", consulta: true },
  { nome: "ENDODIAGNOSE", leitura: "foto" },
  { nome: "IGCC", leitura: "foto" },
];

/** Só os nomes, na ordem em que aparecem no seletor. */
export const NOMES_DE_LOCAL = LOCAIS.map((l) => l.nome);


/**
 * O nome exato deste local, ou "" se ele não estiver na lista.
 *
 * Serve para aceitar o que vier torto de fora — de uma célula da planilha, de
 * um registro antigo — sem deixar entrar um local inventado.
 */
export function nomeDoLocal(local) {
  const nome = normalizarTexto(local || "");
  return NOMES_DE_LOCAL.find((l) => normalizarTexto(l) === nome) || "";
}


/**
 * Neste local lança-se consulta, e não cirurgia?
 *
 * Passa pela lista fechada antes de responder, pelo mesmo motivo de
 * `nomeDoLocal`: o local chega de um registro gravado há meses, ou de uma
 * célula da planilha, e "consultas hrc" minúsculo tem de valer igual.
 */
export function ehLocalDeConsulta(local) {
  const nome = nomeDoLocal(local);
  return nome !== "" && LOCAIS.some((l) => l.nome === nome && l.consulta === true);
}


/**
 * As horas em que o local lembrado volta a pedir confirmação.
 *
 * Eram 07:00 e só. Um corte por dia bastava quando o local durava o plantão
 * inteiro; não basta quando a mesma pessoa opera em dois ou três lugares entre
 * o café e a noite. Com um corte só, quem trocasse de hospital depois do
 * almoço carregava o local da manhã até o dia seguinte — e o app não
 * perguntava nada, porque pelo relógio dele o dia não tinha virado.
 *
 * Três cortes: manhã, depois do almoço e noite. O ciclo fecha no 07:00
 * seguinte, que é o primeiro corte do dia novo.
 *
 * Hora do APARELHO, que é a de quem está no centro cirúrgico.
 */
export const HORAS_DE_CONFIRMAR_LOCAL = [7, 13, 19];

/**
 * O corte mais recente que já passou.
 *
 * Antes das 07:00 não há corte hoje, e o último é o das 19:00 de ONTEM — o
 * plantão da noite atravessa a meia-noite, e nele o local das 19:00 ainda
 * vale. Sem esse caso, quem entrasse às 02:00 seria perguntado de novo no meio
 * da madrugada.
 */
export function ultimoCorteDoLocal(agora) {
  const base = new Date(agora);
  for (const hora of [...HORAS_DE_CONFIRMAR_LOCAL].sort((a, b) => b - a)) {
    const corte = new Date(base);
    corte.setHours(hora, 0, 0, 0);
    if (corte <= base) return corte.getTime();
  }
  const ontem = new Date(base);
  ontem.setDate(ontem.getDate() - 1);
  ontem.setHours(Math.max(...HORAS_DE_CONFIRMAR_LOCAL), 0, 0, 0);
  return ontem.getTime();
}
