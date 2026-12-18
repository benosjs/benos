// Imported first by every devtools test file, so the hook exists before any
// Benos module is evaluated (as the extension's document_start script does).
// Tests record bindings from load so they need not connect first; the default
// mode is covered by bindings-mode.test.ts.
import { installHook } from '../src/hook.js'

export const hook = installHook({ bindings: 'load' })
