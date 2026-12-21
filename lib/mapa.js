/**
 * O que falta no mapa.
 *
 * O mapa é lançado em lote, e é o único momento em que a folha está na mão de
 * quem lança. O que passar daqui com campo vazio só será descoberto na
 * conferência, dias depois e longe do papel que tinha a resposta — por isso o
 * cartão conta as faltas no alto e abre um campo em cada linha que veio sem.
 *
 * Só contam as linhas MARCADAS: linha desmarcada não vai ser gravada, e acusar
 * falta nela seria mandar a pessoa procurar o que não importa.
 *
 * Houve aqui um preenchimento em lote — um campo "para quem está sem" e um
 * botão "usar nos N". Saiu de propósito, por decisão de quem usa o app: um
 * toque distraído atribuiria cirurgia a quem não operou, e cirurgião ERRADO
 * não cai em cesta nenhuma, porque parece completo. Cirurgião em branco cai em
 * "Sem cirurgião" e alguém vai lá. Digitar um por um dá mais trabalho e é o
 * trabalho certo.
 */

const vazio = (v) => !(v || "").toString().trim();

/** Linhas que vão ser gravadas. */
const marcadas = (linhas) => (linhas || []).filter((l) => l && l.incluido);

/**
 * Quantas linhas marcadas estão sem cada campo.
 *
 * É o que o cabeçalho do cartão mostra, para a pessoa saber o tamanho do
 * serviço antes de rolar vinte linhas procurando.
 *
 * `comCirurgiao` existe para a agenda de consultas, que não tem cirurgião
 * nenhum: ali contar "11 sem cirurgião" seria acusar falta do que não se
 * pergunta.
 */
export function faltasDoMapa(linhas, { comCirurgiao = true } = {}) {
  const alvo = marcadas(linhas);
  return {
    cirurgiao: comCirurgiao ? alvo.filter((l) => vazio(l.cirurgiao)).length : 0,
    convenio: alvo.filter((l) => vazio(l.convenio)).length,
  };
}
