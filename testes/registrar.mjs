import { register } from "node:module";
import { pathToFileURL } from "node:url";
register("./resolve-sem-extensao.mjs", pathToFileURL(`${import.meta.dirname}/`));
