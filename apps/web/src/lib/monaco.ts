import * as monaco from "monaco-editor";
import editorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";
import jsonWorker from "monaco-editor/esm/vs/language/json/json.worker?worker";
import cssWorker from "monaco-editor/esm/vs/language/css/css.worker?worker";
import htmlWorker from "monaco-editor/esm/vs/language/html/html.worker?worker";
import tsWorker from "monaco-editor/esm/vs/language/typescript/ts.worker?worker";

let configured = false;

export const ensureMonacoConfigured = () => {
  if (configured) {
    return;
  }
  const globalScope = self as typeof self & {
    MonacoEnvironment?: monaco.Environment;
  };
  globalScope.MonacoEnvironment = {
    getWorker(_moduleId: string, label: string) {
      if (label === "json") {
        return new jsonWorker();
      }
      if (label === "css" || label === "scss" || label === "less") {
        return new cssWorker();
      }
      if (label === "html" || label === "handlebars" || label === "razor") {
        return new htmlWorker();
      }
      if (label === "typescript" || label === "javascript") {
        return new tsWorker();
      }
      return new editorWorker();
    },
  } as monaco.Environment;

  monaco.editor.defineTheme("vueditor-retro", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "748188" },
      { token: "keyword", foreground: "f8e16c" },
      { token: "string", foreground: "8ce99a" },
      { token: "number", foreground: "7dd3fc" },
      { token: "identifier", foreground: "f8fafc" },
    ],
    colors: {
      "editor.background": "#091216",
      "editorLineNumber.foreground": "#476067",
      "editorCursor.foreground": "#f8e16c",
      "editor.selectionBackground": "#1e293a",
    },
  });
  configured = true;
};

export { monaco };
