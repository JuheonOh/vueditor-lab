import type { LanguageSpec } from "./types.js";

export const LANGUAGE_SPECS: LanguageSpec[] = [
  {
    id: "javascript",
    label: "JavaScript",
    monacoLanguage: "javascript",
    sourceFile: "main.js",
    image: "vueditor-node-runner:latest",
    runCommand: "node main.js",
    template: `const name = "JavaScript";\nconsole.log(\`Hello from \${name}!\`);\n`,
  },
  {
    id: "typescript",
    label: "TypeScript",
    monacoLanguage: "typescript",
    sourceFile: "main.ts",
    image: "vueditor-node-runner:latest",
    runCommand: "tsx main.ts",
    template: `const greet = (name: string): string => \`Hello from \${name}!\`;\nconsole.log(greet("TypeScript"));\n`,
  },
  {
    id: "python",
    label: "Python",
    monacoLanguage: "python",
    sourceFile: "main.py",
    image: "vueditor-python-runner:latest",
    runCommand: "python main.py",
    template: `name = "Python"\nprint(f"Hello from {name}!")\n`,
  },
  {
    id: "c",
    label: "C",
    monacoLanguage: "c",
    sourceFile: "main.c",
    image: "vueditor-cpp-runner:latest",
    compileCommand: "gcc main.c -O2 -o main",
    runCommand: "./main",
    template: `#include <stdio.h>\n\nint main(void) {\n  printf("Hello from C!\\n");\n  return 0;\n}\n`,
  },
  {
    id: "cpp",
    label: "C++",
    monacoLanguage: "cpp",
    sourceFile: "main.cpp",
    image: "vueditor-cpp-runner:latest",
    compileCommand: "g++ main.cpp -O2 -std=c++17 -o main",
    runCommand: "./main",
    template: `#include <iostream>\n\nint main() {\n  std::cout << "Hello from C++!" << std::endl;\n  return 0;\n}\n`,
  },
  {
    id: "java",
    label: "Java",
    monacoLanguage: "java",
    sourceFile: "Main.java",
    image: "vueditor-java-runner:latest",
    compileCommand: "javac Main.java",
    runCommand: "java Main",
    template: `public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello from Java!");\n  }\n}\n`,
  },
];

const LANGUAGE_MAP = new Map(LANGUAGE_SPECS.map((language) => [language.id, language]));

export const getLanguageById = (languageId: string): LanguageSpec | undefined =>
  LANGUAGE_MAP.get(languageId);
