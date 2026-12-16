/**
 * As medidas do tema não podem entrar em conta de JavaScript nem levar "px".
 *
 * `ESPACO`, `TEXTO` e `ALVO` não são números: são o TEXTO `"var(--…)"`, e o
 * número mora em `styles/globais.css`. Daí duas armadilhas, as duas silenciosas:
 *
 *   `${ALTURA_DA_BARRA + ESPACO[4]}px`  →  "76var(--espaco-4)px"
 *   `${ESPACO[3]}px`                    →  "var(--espaco-3)px"
 *
 * Nos dois casos o navegador recebe CSS inválido e DESCARTA a regra inteira,
 * sem erro no console e sem nada vermelho na tela. Foi assim que o último
 * paciente da lista passou a ficar escondido atrás da barra de abas: o
 * `padding-bottom` da página virava lixo e valia zero.
 *
 * O jeito certo é somar em CSS, não em JavaScript:
 *
 *   `calc(${ALTURA_DA_BARRA}px + ${ESPACO[4]} + env(safe-area-inset-bottom))`
 *
 * Esta conferência existe porque a armadilha já pegou QUATRO vezes neste
 * projeto, inclusive com o aviso escrito em `lib/estilo.js` logo acima das
 * constantes. Comentário não trava nada; isto trava.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { ok, fim } from "../ok.mjs";

const RAIZ = new URL("../../", import.meta.url).pathname;
const MEDIDAS = "ESPACO|TEXTO|ALVO";

/** O arquivo sem comentários: o próprio aviso em `estilo.js` usa os exemplos. */
function semComentarios(texto) {
  return texto.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
}

const PROIBIDO = [
  {
    nome: "levou px",
    // `${…ESPACO[3]…}px`
    acha: new RegExp(String.raw`\$\{[^}]*\b(?:${MEDIDAS})\b[^}]*\}px`),
  },
  {
    nome: "entrou em conta de JavaScript",
    // `ALTURA + ESPACO[4]`, e também `ESPACO[4] * 2`. A soma dentro de um
    // `calc()` não casa, porque ali vem `+ ${ESPACO[4]}` — com o `${` no meio.
    acha: new RegExp(String.raw`(?:[+\-*/]\s*(?:${MEDIDAS})\s*\[)|(?:\b(?:${MEDIDAS})\s*\[[^\]]+\]\s*[+*/])`),
  },
];

function arquivos(pasta) {
  let achados = [];
  for (const nome of readdirSync(pasta)) {
    if (nome === "node_modules" || nome === ".next" || nome.startsWith(".")) continue;
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) achados = achados.concat(arquivos(caminho));
    else if (nome.endsWith(".js")) achados.push(caminho);
  }
  return achados;
}

const olhados = [];
const problemas = [];
for (const pasta of ["pages", "lib", "componentes"]) {
  let lista = [];
  try {
    lista = arquivos(join(RAIZ, pasta));
  } catch {
    continue; // o app oficial não tem `componentes/conferencia`, por exemplo
  }
  for (const caminho of lista) {
    olhados.push(caminho);
    const linhas = semComentarios(readFileSync(caminho, "utf8")).split("\n");
    linhas.forEach((linha, i) => {
      for (const regra of PROIBIDO) {
        if (regra.acha.test(linha)) {
          problemas.push(`${caminho.slice(RAIZ.length)}:${i + 1} (${regra.nome}) ${linha.trim().slice(0, 90)}`);
        }
      }
    });
  }
}

ok(`varri ${olhados.length} arquivos`, olhados.length > 10, String(olhados.length));
ok("nenhuma medida levou px nem entrou em conta", problemas.length === 0, problemas.join(" | "));

// E a conferência da conferência: as duas formas erradas TÊM de ser pegas,
// senão esta suíte passa para sempre sem olhar nada.
const comPx = "paddingBottom: `${ESPACO[3]}px`";
const comConta = "paddingBottom: `calc(${ALTURA_DA_BARRA + ESPACO[4]}px + env(safe-area-inset-bottom))`";
ok("pega o 'px' colado na medida", PROIBIDO.some((r) => r.acha.test(comPx)));
ok("pega a soma em JavaScript", PROIBIDO.some((r) => r.acha.test(comConta)));

// E não pode reclamar do jeito CERTO, senão vira ruído que alguém desliga.
const certo = "paddingBottom: `calc(${ALTURA_DA_BARRA}px + ${ESPACO[4]} + env(safe-area-inset-bottom))`";
const tambemCerto = "<div style={{ gap: ESPACO[2], padding: `${ESPACO[4]} 0`, minHeight: ALVO }}>";
ok("não reclama do calc correto", !PROIBIDO.some((r) => r.acha.test(certo)), certo);
ok("  nem do uso direto, sem px", !PROIBIDO.some((r) => r.acha.test(tambemCerto)), tambemCerto);

fim();
