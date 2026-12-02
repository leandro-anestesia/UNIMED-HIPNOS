/**
 * O Next resolve `../lib/texto` sem extensão; o Node puro não.
 *
 * Este gancho iguala os dois, para que os testes de unidade rodem contra os
 * ARQUIVOS DE VERDADE do app, e não contra cópias que envelhecem em silêncio.
 */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

export async function resolve(especificador, contexto, proximo) {
  try {
    return await proximo(especificador, contexto);
  } catch (erro) {
    if (erro.code !== "ERR_MODULE_NOT_FOUND" || !especificador.startsWith(".")) throw erro;
    for (const ext of [".js", ".mjs", "/index.js"]) {
      const t = await proximo(especificador + ext, contexto).catch(() => null);
      if (t && existsSync(fileURLToPath(t.url))) return t;
    }
    throw erro;
  }
}
