import {toolchain} from './runtime.js';
import { loadExample, validateCorpus } from './corpus.js';

try {
  toolchain();
  console.log(JSON.stringify(validateCorpus(loadExample()), null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
