/**
 * `textoDaResposta`: cada forma que a API devolve, e o que o app diz dela.
 *
 * A falha que motivou isto voltava "Resposta da API sem bloco de texto" para
 * três causas diferentes. Aqui cada uma tem de se nomear.
 */
import { textoDaResposta } from "../../lib/resposta-da-ia.js";
import { ok, fim } from "../ok.mjs";

const bom = textoDaResposta({ content: [{ type: "text", text: '{"registros":[]}' }], stop_reason: "end_turn" });
ok("resposta normal devolve o texto", bom.texto === '{"registros":[]}' && !bom.erro, JSON.stringify(bom));

// O caso que quebrou: só bloco de raciocínio, cota esgotada.
const pensou = textoDaResposta({ content: [{ type: "thinking", thinking: "" }], stop_reason: "max_tokens" });
ok("só raciocínio + max_tokens vira erro", Boolean(pensou.erro) && !pensou.texto);
ok("  e o recado fala de limite de tamanho", /limite de tamanho/.test(pensou.erro), pensou.erro);
ok("  e diz o que fazer", /metade/.test(pensou.erro), pensou.erro);

const recusa = textoDaResposta({ content: [], stop_reason: "refusal", stop_details: { type: "refusal", category: "bio" } });
ok("recusa é reconhecida como recusa", /recusou/.test(recusa.erro || ""), recusa.erro);
ok("  e carrega a categoria", /bio/.test(recusa.erro || ""), recusa.erro);
ok("  e NÃO se confunde com limite de tamanho", !/limite de tamanho/.test(recusa.erro || ""), recusa.erro);

const semCat = textoDaResposta({ content: [], stop_reason: "refusal" });
ok("recusa sem categoria não inventa texto",
  /recusou/.test(semCat.erro || "") && !/motivo:/.test(semCat.erro || ""), semCat.erro);

const estranho = textoDaResposta({ content: [{ type: "tool_use" }], stop_reason: "pause_turn" });
ok("forma desconhecida nomeia stop_reason", /pause_turn/.test(estranho.erro || ""), estranho.erro);
ok("  e lista os blocos que vieram", /tool_use/.test(estranho.erro || ""), estranho.erro);

// Texto em branco conta como ausente — senão o JSON.parse estoura depois, com
// um erro que não aponta para cá.
ok("texto em branco não passa por texto",
  Boolean(textoDaResposta({ content: [{ type: "text", text: "   " }], stop_reason: "max_tokens" }).erro));
ok("resposta vazia não estoura", Boolean(textoDaResposta({}).erro));

fim();
