import { opcoesDe } from "./estados";
import { cabecalhos, camposDaLinha } from "./linha";

/**
 * Os totais que ficam na primeira linha de cada aba de mês da planilha
 * particular.
 *
 * Três números, lado a lado, à direita da tabela:
 *
 *   Total do filtro    SUBTOTAL: acompanha o filtro. Sem filtro é o mês
 *                      inteiro; filtrando por quem recebeu, por local ou por
 *                      "Recebido = Sim", mostra a soma só do que sobrou na
 *                      tela.
 *   Recebido no mês    o que já entrou, do mês inteiro, filtro ou não.
 *   A receber no mês   o que falta entrar.
 *
 * POR QUE SUBTOTAL, e não SOMA: SOMA conta também as linhas que o filtro
 * escondeu. Só SUBTOTAL(109) as ignora. Ele soma só NÚMERO — por isso o Valor
 * é gravado como número (`linhaParaPlanilha`), e não como o texto "400".
 *
 * POR QUE O "RECEBIDO NO MÊS" NÃO ACOMPANHA O FILTRO: não existe SOMA
 * condicional que respeite filtro. Ele é o número fixo do mês; e para ver o
 * recebido dentro de um filtro basta filtrar "Recebido = Sim" — aí o primeiro
 * número já é esse.
 *
 * POR QUE NA LINHA 1, e à direita: o filtro esconde LINHAS inteiras. Um total
 * numa linha de dados sumiria junto com ela; a linha 1 é o cabeçalho, que o
 * filtro nunca esconde e que fica congelada ao rolar. À direita, com uma
 * coluna de folga, para o filtro que a pessoa criar não engolir os totais.
 */

/** Letra da coluna (A=0), até Z — a planilha particular não passa de W. */
function letra(indice) {
  return String.fromCharCode(65 + indice);
}

/**
 * Como o idioma da planilha escreve fórmula: o separador dos argumentos e o
 * decimal. Onde o decimal é vírgula, o argumento é ponto e vírgula — escrever o
 * errado não dá erro de API, a célula só fica com a fórmula quebrada.
 *
 * A regra de verdade é a do decimal; em vez de manter uma lista de idiomas,
 * pergunta-se ao próprio Intl como aquele idioma escreve "1,1".
 */
export function separadorDeArgumentos(locale) {
  try {
    const decimal = new Intl.NumberFormat((locale || "pt_BR").replace("_", "-")).format(1.1).charAt(1);
    return decimal === "," ? ";" : ",";
  } catch {
    return ";";
  }
}

/**
 * Onde ficam os totais e o que escrever neles, ou `null` se este modelo não
 * tem coluna de valor — só a planilha particular tem.
 *
 * `faixa` é a faixa em texto da linha 1 ("R1:W1"); `valores` é a linha, e
 * `colunasDeValor` são os índices (0-based) das células que são dinheiro, para
 * a formatação.
 */
export function totaisDoMes(modelo, locale) {
  const campos = camposDaLinha(modelo);
  const iValor = campos.findIndex((c) => c.key === "valor");
  const iRecebido = campos.findIndex((c) => c.key === "recebido");
  if (iValor < 0 || iRecebido < 0) return null;

  const s = separadorDeArgumentos(locale);
  const valor = `$${letra(iValor)}$2:$${letra(iValor)}`;
  const recebido = `$${letra(iRecebido)}$2:$${letra(iRecebido)}`;
  const SIM = opcoesDe("recebido").find((o) => o.valor === "sim").rotulo;

  // Uma coluna de folga depois da tabela, para o filtro não engolir isto.
  const inicio = cabecalhos(modelo).length + 1;
  const colRecebido = letra(inicio + 3);

  const valores = [
    "Total do filtro",
    `=SUBTOTAL(109${s}${valor})`,
    "Recebido no mês",
    `=SUMIFS(${valor}${s}${recebido}${s}"${SIM}")`,
    "A receber no mês",
    `=SUM(${valor})-${colRecebido}1`,
  ];

  return {
    faixa: `${letra(inicio)}1:${letra(inicio + valores.length - 1)}1`,
    valores,
    inicio,
    colunasDeValor: [inicio + 1, inicio + 3, inicio + 5],
  };
}
